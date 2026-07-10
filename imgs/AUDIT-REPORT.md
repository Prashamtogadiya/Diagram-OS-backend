# Full-Project Audit Report

**Date:** 2026-07-10
**Scope:** every backend module (config, middlewares, models, repositories, services, controllers, routes, sockets, jobs, utils) and the frontend (API layer, stores, hooks, editor, auth pages, utils).
**Verification:** `tsc --noEmit` passes on both projects; ESLint clean on all changed files.

The codebase was already in good shape — solid architecture, good comments, correct auth flows. The issues found were edge cases: errors that would surface as a blank `500 Internal server error` instead of a helpful message, silent data loss in rare timing windows, and a few places where a malformed input could crash a request. Everything below is fixed.

---

## Part 1 — Backend fixes

### 1.1 Unknown errors returned ugly 500s instead of graceful messages
**File changed:** `backend/src/middlewares/error.middleware.ts`

**Problem:** The central error handler only understood two error types (`ApiError` and Mongoose `CastError`). Every other predictable failure fell through to a generic 500:

- **Mongoose validation errors** (e.g. a name longer than the schema's 80-char limit) → 500, even though it's the client's fault.
- **Duplicate-key errors** (Mongo code 11000): two people signing up with the same email at the same moment both pass the "does this email exist?" check, then the second insert hits the unique index → 500 instead of "account already exists".
- **Multer upload errors**: uploading a 10 MB avatar exceeded the 5 MB limit and produced a raw 500 with no explanation.
- **Malformed JSON bodies** and **oversized payloads** from body-parser → 500.

**Fix:** The handler now translates each of these into the correct status code with a human-readable message: schema validation → 400 with the field's message, duplicate key → 409, upload limits → 400 with "File is too large (max 5 MB)", broken JSON → 400 "Malformed JSON body", oversized body → 413. Users see *why* the request failed; genuinely unexpected errors are still logged with a stack trace and masked in production.

### 1.2 Server had no last-resort crash logging or clean shutdown
**Files changed:** `backend/src/index.ts`, `backend/src/jobs/queue.ts`

**Problem:**
- No `unhandledRejection` / `uncaughtException` handlers. On Node ≥15 a single stray rejected promise kills the process **with nothing in your logs** explaining the restart.
- Shutdown was abrupt: `server.close()` was called but not awaited, Redis was never disconnected, the BullMQ email worker was never closed (an email being sent at that moment could be half-processed), and open websockets would have held the server open if the process weren't force-killed by `process.exit(0)` on the next line.

**Fix:**
- Added process-level handlers: unhandled rejections are logged (with stack) and the app keeps running; uncaught exceptions are logged and the process exits so the supervisor restarts it in a known-good state.
- Rewrote shutdown: close Socket.io (drops websockets that would block draining), await the HTTP server close, close the email worker gracefully (added `stopWorkers()` in `queue.ts`), disconnect Mongo, quit Redis — with a 10-second force-exit deadline so a stuck connection can't hang shutdown forever. A repeated Ctrl-C is also ignored instead of running shutdown twice.

### 1.3 Config could boot with garbage values
**Files changed:** `backend/src/config/env.ts`, `backend/src/app.ts`

**Problem:** `PORT=abc` produced `NaN` and the server silently listened on a random port. Also, in production behind a reverse proxy (nginx, Render, Railway…), Express sees the *proxy's* IP for every request — so the rate limiter would count all your users as one client and lock everyone out together.

**Fix:** Added a `numeric()` env reader that throws at boot on non-numeric `PORT`/`SMTP_PORT` (fail fast beats a mystery port at 2 a.m.). Added `app.set('trust proxy', 1)` in production so the real client IP flows into rate limiting.

### 1.4 OAuth login could 500 on real-world provider responses
**File changed:** `backend/src/services/oauth.service.ts`

**Problems (four separate edge cases):**
1. **Mixed-case emails.** Google/GitHub can report `John@Gmail.com`. Our user schema stores lowercase. The exact-match lookup missed, so the code tried to *create* the account — and the lowercase unique index rejected it → 500. The user could literally never log in.
2. **GitHub's `/user/emails` endpoint returns an error object** (not an array) when the token lacks the email scope — calling `.find()` on it crashed the request.
3. **Network failures** while contacting the provider surfaced as a raw "fetch failed" 500 instead of a clear "provider unreachable" message.
4. Provider responses with non-JSON bodies crashed `res.json()`.

**Fix:** Emails are lowercased before lookup/creation; the emails response is guarded with `Array.isArray`; all provider calls go through a wrapper that turns network failures into a 503 "Could not reach Google/GitHub — try again in a moment"; every `.json()` has a fallback. Added log lines for rejected code exchanges and successful OAuth logins.

### 1.5 Deleting a board left dead notifications behind
**File changed:** `backend/src/services/board.service.ts`

**Problem:** `remove()` deleted the board's elements, comments, versions and invitations — but **not the notifications** that point at it. Every mention/invite notification in recipients' feeds kept deep-linking to a board that 404s, forever.

**Fix:** Notifications referencing the board are deleted in the same cleanup pass. Also added a log line for board deletion (a destructive action worth an audit trail).

### 1.6 Accepting an invitation to a deleted board "succeeded" into a dead end
**File changed:** `backend/src/services/board.service.ts`

**Problem:** If the board was deleted between the invite being sent and the recipient clicking Accept, the code still marked the invitation "accepted" and routed the user to `/board/<dead-id>` — a confusing 404 with the invite now consumed.

Additionally, the member insert used `$addToSet` on the whole `{ user, role }` object — a user who already had a *different* role on the board would be added a **second time** with the new role, corrupting the members list.

**Fix:** The board is loaded first; if it's gone the invitation is deleted and the user gets a clear 404 "This board no longer exists". The member insert is skipped when the user already holds any role on the board.

### 1.7 Scene autosave silently threw away elements past 20,000
**File changed:** `backend/src/services/element.service.ts`

**Problem:** `syncScene` did `elements.slice(0, 20000)` — a scene with 20,001 elements saved the first 20,000 and *silently dropped the rest*. On the next load those elements were gone with no warning. Silent data loss is the worst kind.

**Fix:** Oversized scenes are now rejected with a clear 400 ("Scene has too many elements (max 20000)") plus a server-side warning log — the client keeps its in-memory copy and the user is told via the new autosave failure toast (see 2.3).

### 1.8 Board lock was only enforced in the UI
**File changed:** `backend/src/services/element.service.ts`

**Problem:** The frontend disables editing on a locked board (for everyone but the owner), but the API happily accepted `PUT /boards/:id/elements` from any editor. Anyone with a token could bypass the lock with one curl command.

**Fix:** `syncScene` now applies the exact same rule as the UI: a locked board rejects scene writes from everyone except the owner (403 "Board is locked").

### 1.9 File storage errors were indistinguishable 500s
**File changed:** `backend/src/services/upload.service.ts`

**Problem:** A request for a deleted/nonexistent Drive file id threw a raw googleapis error → 500. Same for uploads failing due to an expired refresh token or quota — a masked 500 with no server log context.

**Fix:** Drive errors are caught and classified: 404s → clean "Image not found"; everything else → 503 "storage backend unavailable" with a detailed error log (file id, HTTP status, message). Successful uploads are now logged too (file id, name, type).

### 1.10 User search with an empty query enumerated every account
**File changed:** `backend/src/services/user.service.ts` (+ validator, see 1.12)

**Problem:** `GET /users/search?q=` built an empty regex that matches *everything* — any logged-in user could list accounts (name + email) with no search intent. Also useless results for the mention picker.

**Fix:** Queries shorter than 2 characters return an empty list; the route also validates `q` now.

### 1.11 Malformed ids in comment mentions crashed with a 500
**File changed:** `backend/src/services/comment.service.ts` (+ validator, see 1.12)

**Problem:** Mention ids come from the client. A malformed one made `new Types.ObjectId(id)` throw a `BSONError` — which is *not* a Mongoose CastError, so it fell through to a 500. Also, a reply's `parent` id was never checked against the board — a comment could be attached as a reply to a thread **on a different board**.

**Fix:** Invalid mention ids are filtered out (`ObjectId.isValid`), and a reply's parent must exist on the same board or the request gets a 400.

### 1.12 Missing request validation on several endpoints
**Files changed:** `backend/src/validators/user.validator.ts` (new), `backend/src/validators/template.validator.ts` (new), `backend/src/validators/board.validator.ts`, `backend/src/routes/user.routes.ts`, `backend/src/routes/template.routes.ts`, `backend/src/routes/board.routes.ts`

**Problem:** Several endpoints had no input validation at all, so bad input either hit schema errors (500 before fix 1.1) or crashed deeper in the stack:

| Endpoint | Gap |
|---|---|
| `PATCH /users/me` | no name rules — empty or 5,000-char names reached the DB layer |
| `GET /users/search` | `q` unvalidated |
| `POST /templates` | `boardId`/`name`/`description`/`category` unvalidated |
| `POST /templates/:id/instantiate` | template id shape unvalidated |
| `POST /boards/:id/archive` | `archived` not required boolean — missing body made the call a silent no-op |
| `POST /boards/invitations/:id/respond` | invitation id + `accept` boolean unvalidated |
| `DELETE /boards/:id/members/:memberId` | `memberId` unvalidated → `BSONError` 500 |
| comment `mentions` array | element shape unvalidated |
| scene sync | no upper bound on array length at the validation layer |

**Fix:** Added validation chains for all of the above (two new validator files; new rules wired into the three route files). Every one now fails fast with a specific 400 message.

---

## Part 2 — Frontend fixes

### 2.1 The last ~1.5 seconds of edits were lost when leaving the editor
**File changed:** `frontend/src/features/editor/hooks/useAutosave.ts`

**Problem (subtle but real):** Autosave debounces writes by 1.5 s and tries to "flush pending changes on unmount". But React runs effect cleanups in declaration order — and in `EditorPage` the scene-loading effect (whose cleanup calls `reset()`, wiping the elements and the dirty flag) is declared *before* `useAutosave`. So by the time autosave's cleanup ran, the store already said "nothing to save". Result: draw something, immediately click back to the dashboard → those last edits silently never reached the server (or localStorage for guests).

**Fix:** The autosave subscription now captures the latest dirty element list in a local variable as changes stream in. The unmount flush persists *that captured copy* instead of re-reading the (already reset) store. Works identically for cloud boards and guest localStorage boards.

### 2.2 Email verification page showed "invalid link" after a successful verification
**File changed:** `frontend/src/features/auth/pages/VerifyEmailPage.tsx`

**Problem:** The app runs in React StrictMode (see `main.tsx`), which double-invokes effects in development. The verification token is single-use: the first call verified the email and consumed the token, the second call failed with "invalid or expired" — and overwrote the success state. The user's email *was* verified, but the page told them the link was broken.

**Fix:** A ref guard ensures the token is exchanged exactly once (the same pattern `OAuthCallbackPage` already used for its single-use OAuth code). Also, a missing token now initializes the page directly in the error state instead of set-state-in-effect.

### 2.3 Autosave failures were completely invisible to the user
**File changed:** `frontend/src/features/editor/hooks/useAutosave.ts`

**Problem:** Every autosave failure (offline, expired session, board locked, scene too large) was swallowed by an empty `catch`. A user could edit for an hour with nothing being saved and no hint anything was wrong.

**Fix:** Failures now surface a warning toast — "Autosave failed — your latest changes are not saved yet / We will retry automatically on your next change" — throttled to at most one per 30 seconds so an offline stretch doesn't stack toasts.

### 2.4 Arrow-key nudge could crash the editor
**File changed:** `frontend/src/features/editor/hooks/useCanvasShortcuts.ts`

**Problem:** Nudging read `elements[id].x` for every selected id. If a collaborator deleted one of those elements in the same instant (selection briefly stale), `elements[id]` is `undefined` → `TypeError` → React error boundary kills the canvas.

**Fix:** Stale ids are filtered out before building the patch.

### 2.5 SVG export could crash on imported scenes
**File changed:** `frontend/src/features/editor/utils/exporters.ts`

**Problem:** The SVG exporter destructured `el.style` and called `.replace()` on `stroke` unconditionally. Elements from imported JSON files (or older scenes) may lack style fields — one such element crashed the *entire* export.

**Fix:** All style fields destructure with sensible defaults (`stroke '#333333'`, `fill 'transparent'`, `strokeWidth 2`, `fontSize 16`, `cornerRadius 0`) and `el.style ?? {}` guards a missing style object entirely.

### 2.6 JSON scene import trusted the file blindly
**File changed:** `frontend/src/features/editor/utils/exporters.ts` (`parseSceneJson`)

**Problem:** Any array in the file was cast straight to `CanvasElement[]` and pushed into the store. An element missing its `id`, or with `x: "abc"`, would then ride along in every autosave — and the server's validation would reject the **whole scene**, permanently wedging autosave for that board (combined with 2.3, previously with no visible symptom at all).

**Fix:** Each imported entry is sanitized: entries without a string `id`/`type` are dropped; numeric fields are coerced with finite-number checks and defaults; `style`/`data` must be objects. A file that yields zero valid elements throws a clear "Scene file contains no valid elements" (shown as a toast by the existing import handler).

### 2.7 Lint error in SQL import
**File changed:** `frontend/src/features/editor/utils/sqlImport.ts`

**Problem:** A doc comment contained an invisible zero-width space (used to escape `*/` inside a comment), tripping ESLint's `no-irregular-whitespace` as a hard error.

**Fix:** Reworded the comment; no code change.

---

## Things reviewed and deliberately left alone

- **Refresh-token rotation & reuse detection** — already atomic and correct (single-flight refresh on the client, `$pull`-based consume on the server).
- **Socket room access control** — `board:join` already re-checks membership server-side; write relays already respect viewer role.
- **Regex injection in search** — both user and board search already escape regex metacharacters.
- **SVG XSS via the file proxy** — already neutralized with a sandboxing `Content-Security-Policy` on streamed files.
- **Guest-board migration, invite deep-linking, presence cursor carry-over** — all handle their edge cases correctly.
- Remaining ESLint messages in `CanvasStage.tsx` / `FlowSimulationLayer.tsx` (refs during render, `react-refresh` export warnings) are stylistic rule findings in intentional Konva integration code, not defects — changing them risks behavior for zero user benefit.

## Files changed (complete list)

**Backend (14):**
`src/middlewares/error.middleware.ts` · `src/index.ts` · `src/jobs/queue.ts` · `src/config/env.ts` · `src/app.ts` · `src/services/oauth.service.ts` · `src/services/board.service.ts` · `src/services/element.service.ts` · `src/services/upload.service.ts` · `src/services/user.service.ts` · `src/services/comment.service.ts` · `src/validators/board.validator.ts` · `src/validators/user.validator.ts` (new) · `src/validators/template.validator.ts` (new) · plus route wiring in `src/routes/user.routes.ts`, `src/routes/template.routes.ts`, `src/routes/board.routes.ts`

**Frontend (5):**
`src/features/editor/hooks/useAutosave.ts` · `src/features/auth/pages/VerifyEmailPage.tsx` · `src/features/editor/hooks/useCanvasShortcuts.ts` · `src/features/editor/utils/exporters.ts` · `src/features/editor/utils/sqlImport.ts`
