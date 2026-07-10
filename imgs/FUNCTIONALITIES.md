# DiagramOS / Elemenz — Functionality Ledger

A single source of truth for **every functionality this project can have**: what it does, why the product needs it, the before/after it changes, and why it's worth building.

**How to read the status tags**
- ✅ **Built** — exists in the codebase today.
- 🟡 **Partial** — foundation exists, but the spec asks for more.
- ⬜ **Planned** — in the master spec (`plan.txt`), not yet built.

**How to read each entry**
- **Does** — what the feature actually does for the user.
- **Why we need it** — the product reason it exists.
- **Before → After** — the user's world without it vs. with it.
- **Why build it** — the payoff / what unlocks.

> Product vision (from `plan.txt`): DiagramOS is **not** an Excalidraw clone. It's an *engineering workspace* — a blend of Excalidraw + Figma + Miro + Lucidchart + Notion + VS Code + Linear — where developers design architectures, draw system-design diagrams, model databases, collaborate live, present, and simulate request flow.

---

## Table of contents

1. [Authentication & Accounts](#1-authentication--accounts)
2. [Whiteboard / Canvas Engine](#2-whiteboard--canvas-engine)
3. [Drawing Tools](#3-drawing-tools)
4. [System Design Mode](#4-system-design-mode)
5. [Smart Connectors](#5-smart-connectors)
6. [Live Code Blocks](#6-live-code-blocks)
7. [Database Designer (ERD)](#7-database-designer-erd)
8. [Flowchart Mode](#8-flowchart-mode)
9. [Realtime Collaboration](#9-realtime-collaboration)
10. [Board Management](#10-board-management)
11. [Presentation Mode](#11-presentation-mode)
12. [Export](#12-export)
13. [Import](#13-import)
14. [Board Analytics](#14-board-analytics)
15. [Version History](#15-version-history)
16. [Comments](#16-comments)
17. [Search](#17-search)
18. [Command Palette](#18-command-palette)
19. [Keyboard Shortcuts](#19-keyboard-shortcuts)
20. [Request Flow Simulation](#20-request-flow-simulation)
21. [Performance & Scale](#21-performance--scale)
22. [Backend Platform](#22-backend-platform)
23. [Security](#23-security)
24. [Gap Summary — what's left to build](#24-gap-summary--whats-left-to-build)

---

## 1. Authentication & Accounts

| Feature | Status |
|---|---|
| Signup / Login / Logout | ✅ Built |
| JWT access + rotating refresh tokens | ✅ Built |
| Email verification | ✅ Built |
| Forgot / reset password | ✅ Built |
| Google OAuth | ✅ Built |
| GitHub OAuth | ✅ Built |
| Profile edit | ✅ Built |
| Avatar upload | ✅ Built |
| Refresh-token reuse detection (max 5 sessions) | ✅ Built |
| Guest → account migration | ✅ Built |

**Does** — Lets a user create an identity, prove it (password or OAuth), stay signed in securely across sessions, and carry an anonymous "guest" board into a real account after signup.

**Why we need it** — Boards are private, shareable, and role-scoped. None of that is possible without a trustworthy identity to attach ownership and permissions to.

**Before → After** — Before: anyone editing is anonymous; no ownership, no sharing, no persistence tied to a person. After: every board has an owner, invites resolve to real users, and a session survives refreshes without re-login.

**Why build it** — It's the gate for every collaboration, sharing, and billing feature. Rotating refresh tokens + reuse detection mean a stolen token gets caught instead of granting silent long-term access.

**Notable design points already in place**
- Refresh tokens are httpOnly cookies scoped to `/api/auth`; access tokens live in memory only.
- Passwords hashed with bcrypt cost 12, `select:false` so they never leave the DB by accident.
- OAuth buttons only render when the matching `VITE_*` client id is present (see `frontend/.env`).

---

## 2. Whiteboard / Canvas Engine

| Feature | Status |
|---|---|
| Infinite canvas | ✅ Built |
| Zoom (to-cursor) / Pan | ✅ Built |
| Dot grid + snap-to-grid | ✅ Built |
| Minimap (click-to-pan) | ✅ Built |
| Marquee selection box + multi-select | ✅ Built |
| Alignment guides | ✅ Built |
| Context menu | ✅ Built |
| Undo / Redo (100-step) | ✅ Built |
| Copy / Paste / Duplicate / Delete | ✅ Built |
| Rotate / Resize (transform handles) | ✅ Built |
| Group / Ungroup | ✅ Built |
| Lock / Unlock | ✅ Built |
| Layer ordering (z-index) | ✅ Built |
| Viewport culling | ✅ Built |
| **Rulers** | ⬜ Planned |

**Does** — Provides the spatial surface everything else lives on: an unbounded coordinate space you pan and zoom through, with selection, transforms, snapping, and a reversible edit history.

**Why we need it** — This is the product. Every shape, node, table, and comment is positioned in "world" space and rendered through the viewport camera. Without a solid canvas, no feature above it is usable.

**Before → After** — Before: a fixed, cramped drawing area where you fight for space and can't undo mistakes. After: an infinite plane where you zoom from a whole-system overview down to one API box, nudge with snapping, and undo any gesture as one step.

**Why build it** — The canvas is where the product's "feel" is won or lost. Zoom-to-cursor, one-gesture-one-undo, and culling are what make it feel like Figma instead of a toy.

**Ruler gap** — `plan.txt` lists **Rulers** (edge measurement guides). Not present yet. Would add top/left rule bars that track the viewport transform and show cursor position — useful for precise layout work.

---

## 3. Drawing Tools

| Tool | Status |
|---|---|
| Rectangle | ✅ Built |
| Ellipse | ✅ Built |
| Diamond | ✅ Built |
| Triangle | ✅ Built |
| Line | ✅ Built |
| Arrow | ✅ Built |
| Pencil / Brush / Highlighter (freehand) | ✅ Built |
| Auto-perfect (stroke → shape recognition) | ✅ Built |
| Fade pen (ephemeral pointer ink) | ✅ Built |
| Eraser (drag-to-erase) | ✅ Built |
| Text (size-from-drag) | ✅ Built |
| Sticky note | ✅ Built |
| Frame | ✅ Built |
| Image | ✅ Built |
| Code block | ✅ Built (see §6) |
| **Circle** (constrained, distinct from ellipse) | ⬜ Planned |
| **Bezier curve** tool | ⬜ Planned |
| **Video** element | ⬜ Planned |
| **Markdown block** element | ⬜ Planned |

**Does** — The palette of primitives a user drops on the canvas. Includes smart extras: freehand strokes can auto-snap into clean shapes, and a "fade pen" leaves temporary ink for pointing during a call.

**Why we need it** — Diagrams are built from shapes, text, and annotations. The freehand + auto-perfect combo lets users sketch fast and still get crisp output.

**Before → After** — Before: you either draw perfect shapes slowly with a mouse, or draw fast and ugly. After: you scribble a rough circle and it snaps to a real ellipse; you point at a component with fade ink that self-erases.

**Why build it** — Low-friction input is the difference between "I'll diagram this later" and "I'll diagram this now." Every added primitive widens what a user can express without leaving the app.

**Gaps in the spec**
- **Bezier curve** — a proper draggable-control-point curve tool (today curves only exist inside connectors/arrows).
- **Video** — embed a video element (demo clips, recorded flows) on the canvas.
- **Markdown block** — a rich text block that renders Markdown (headings, lists, links) — the Notion-flavored half of the vision.
- **Circle** — a shift-constrained perfect circle as its own tool, separate from free-ratio ellipse.

---

## 4. System Design Mode

| Feature | Status |
|---|---|
| Architecture-icon library (`node` elements) | ✅ Built |
| Services (client/server/microservice/gateway/LB/cache/CDN/queue/worker…) | ✅ Built |
| Clients (browser/web/mobile/iOS/Android/desktop/CLI/IoT) | ✅ Built |
| AWS (API Gateway, Lambda, EC2, Fargate, S3, CloudFront, Route53, ELB, IAM, Cognito, RDS, Aurora, DynamoDB, Redshift, ElastiCache…) | ✅ Built |
| Kubernetes (cluster/pod/deployment/service/ingress/statefulset/configmap/secret/PVC) | ✅ Built (in library) |
| Databases (Mongo/Postgres/MySQL/Redis/Elastic/Cassandra/Neo4j) | ✅ Built (in library) |
| Queues (Kafka/RabbitMQ/Redis Streams/SQS/NATS) | ✅ Built (in library) |
| Auth providers (JWT/OAuth/Firebase/Clerk/Auth0) | ✅ Built (in library) |
| Library search panel (`LibraryPanel.tsx`) | ✅ Built |
| Size-proportional node typography | ✅ Built |

**Does** — Swaps a generic shape palette for a categorized library of real engineering icons. A `node` element carries an icon key + label + color and renders as a labeled component box.

**Why we need it** — This is the feature that makes DiagramOS an *engineering* workspace, not a generic whiteboard. A "Lambda" or "Kafka" node communicates intent instantly to another engineer.

**Before → After** — Before: you draw a rectangle and hand-label it "API Gateway," and it looks like every other rectangle. After: you drag a real API Gateway node; the diagram reads like a Lucidchart/Cloudcraft architecture at a glance.

**Why build it** — It's the core differentiator vs. Excalidraw. It also feeds downstream features (connectors get protocol meaning, request-flow simulation has typed nodes to animate between).

---

## 5. Smart Connectors

| Feature | Status |
|---|---|
| Endpoint-bound connectors (auto re-route on drag) | ✅ Built |
| Typed kinds: HTTP / HTTPS / WebSocket / TCP / UDP / Kafka / Redis / Cron / GraphQL / gRPC / Queue / DB | ✅ Built |
| Live bezier routing + border anchoring | ✅ Built |
| Protocol label at true curve midpoint | ✅ Built |
| Animated "marching ants" data-flow | ✅ Built |

**Does** — A connector stores only two element ids + a protocol kind, and recomputes its curve live from the current positions of both endpoints. Drag either box and every attached line re-routes instantly. Each connector *means* something (an HTTP call, a Kafka topic, a DB connection).

**Why we need it** — In architecture diagrams, the *edges* carry as much meaning as the nodes. "Service A → Service B over gRPC" is a design decision worth showing explicitly.

**Before → After** — Before: you draw static lines that detach visually the moment you move a box, and a line is just a line with no semantic. After: lines stay glued to their boxes, curve cleanly, and are labeled with the protocol they represent.

**Why build it** — Typed connectors turn a picture into a *model* — the same data that draws the arrow can later drive request-flow simulation (§20) and validation ("this queue has no consumer").

**Design note** — Connectors hold no stale geometry, so cascade-delete matters: deleting a node also deletes its orphaned connectors in one undo step (see `deleteElements()` orphan-connector logic).

---

## 6. Live Code Blocks

| Feature | Status |
|---|---|
| Code block element on canvas | ✅ Built |
| Multi-language: TS / Java / Go / Python / Rust / SQL / JSON / YAML / Bash | 🟡 Partial |
| Syntax highlighting | 🟡 Partial |
| Line numbers | 🟡 Partial |
| Copy button | 🟡 Partial |
| Collapse / Expand | ⬜ Planned |
| Auto-resize to content | 🟡 Partial |

**Does** — Embeds a real code snippet, syntax-highlighted, directly on the board next to the component it describes.

**Why we need it** — Architecture is often clearest when the diagram sits next to the actual handler, schema, or config it represents. Keeps design and implementation in one view.

**Before → After** — Before: code lives in a separate editor/gist; readers context-switch between the diagram and the repo. After: the relevant snippet is pinned right on the node it belongs to, highlighted and copyable.

**Why build it** — It's the "VS Code inside the whiteboard" half of the vision. Verify current coverage against the spec's language list and add collapse/expand + a proper highlighter (e.g. Shiki/Prism) where missing.

---

## 7. Database Designer (ERD)

| Feature | Status |
|---|---|
| Table / entity element with columns | ✅ Built |
| Column editor (name/type/PK/FK/index) | ✅ Built |
| PK 🔑 / FK 🔗 glyphs, auto-height from row count | ✅ Built |
| Generate SQL DDL (`CREATE TABLE` / `CREATE INDEX`) | ✅ Built |
| Relationships (FK-linked connectors between tables) | ✅ Built (feature-2) |
| **Import SQL** | ✅ Built (feature-2) |
| **Reverse-engineer SQL → diagram** | ✅ Built (feature-2) |

> **Implemented (feature-2 — see [`feature-2.md`](./feature-2.md)).** Export/Import menu → **SQL schema** opens a paste-DDL dialog. A pure parser (`utils/sqlImport.ts`) turns `CREATE TABLE` statements into ER `table` elements laid out in a grid, and draws `db` connectors for every foreign key. Handles nested-paren types (`DECIMAL(10,2)`), schema-qualified names, MySQL backticks, inline `REFERENCES`, and table-level `PRIMARY KEY` / `FOREIGN KEY` / `UNIQUE`. No eval, no network, bounded input → no attack surface.

**Does** — Lets you model a relational schema visually: each table is an element whose `data.columns` is the single source of truth, and that same data generates real SQL DDL.

**Why we need it** — Database design is a first-class engineering task. Doing it visually (and exporting runnable SQL) closes the loop from sketch to schema.

**Before → After** — Before: you design schemas in a separate tool (dbdiagram/Lucidchart) and hand-copy them into migrations. After: you draw the tables, toggle PK/FK/index, and export `CREATE TABLE` statements directly.

**Why build it** — The sketch → schema round-trip is a genuine workflow win. The missing half is the *reverse*: paste existing SQL and get a diagram — huge for onboarding onto an existing database.

**Gaps** — `plan.txt` explicitly lists **Import SQL** and **Reverse engineer SQL**. Neither exists yet (`exporters.ts` only *generates* SQL). Adding a SQL parser → table elements would make this bidirectional.

---

## 8. Flowchart Mode

| Feature | Status |
|---|---|
| Flowchart nodes (process/terminator/IO) | ✅ Built (feature-3) |
| Decision nodes (diamond) | ✅ Built (feature-3) |
| Swimlanes | ✅ Built (feature-3) |
| Loops | 🟡 Emergent — build from decision node + connector (feature-3) |
| Decision trees | 🟡 Emergent — build from decision nodes + connectors (feature-3) |

> **Implemented (feature-3 — see [`feature-3.md`](./feature-3.md)).** New toolbar group: Process (rounded rect), Decision (diamond), Start/End (stadium), Input/Output (parallelogram), and Swimlane (multi-lane titled container). Drag to size, double-click to label, wire with the existing connector tool. New element types only — backend `type` is a free string with schemaless `data`, so zero migration. Loops and decision trees are composed from decision nodes + labeled connectors.

**Does** — A dedicated mode for process/logic diagrams: typed flowchart nodes, decision branches, loops, and swimlane containers that group nodes by actor/system.

**Why we need it** — Not every diagram is an architecture. Onboarding flows, CI pipelines, and business logic are flowcharts. This rounds out DiagramOS as a general engineering diagramming tool.

**Before → After** — Before: you fake flowcharts with generic diamonds and arrows, with no lane structure. After: real decision nodes with labeled Yes/No branches and swimlanes that keep each actor's steps in their own column.

**Why build it** — Mostly greenfield. The shape primitives exist; what's missing is the *semantics* (decision branching, loop-back edges) and *swimlane containers*. High value, clearly scoped.

---

## 9. Realtime Collaboration

| Feature | Status |
|---|---|
| Per-board Socket.io rooms | ✅ Built |
| Live cursors (throttled 50ms) | ✅ Built |
| Presence avatars | ✅ Built |
| Live drawing / element sync | ✅ Built |
| Typing indicator | ✅ Built |
| Board lock | ✅ Built |
| Conflict resolution (last-write-wins per element) | ✅ Built |
| Presentation-follow sync | ✅ Built |

**Does** — Multiple users edit the same board simultaneously: they see each other's cursors, presence, and edits in real time, with server-side access checks on join and role-gated element relay.

**Why we need it** — Architecture and design reviews are collaborative by nature. Realtime editing is the Miro/Figma expectation; without it the product is single-player.

**Before → After** — Before: one person edits, exports an image, pastes it in Slack, collects comments, edits again — a slow async loop. After: the whole team is on the board at once, pointing, editing, and discussing live.

**Why build it** — It's a core pillar of the vision and a major retention driver. The security model is already solid: socket joins re-check `assertAccess`, and `viewer`-role sockets are dropped server-side (defense-in-depth), not just hidden in the UI.

**Known tradeoff** — Conflict policy is **last-write-wins per element** (no CRDT/OT). Correct for the common case (users editing different elements); the same element edited simultaneously by two people resolves to whoever saved last. Documented deliberately in `boardSocket.ts`.

---

## 10. Board Management

| Feature | Status |
|---|---|
| Create / Rename / Duplicate | ✅ Built |
| Archive / Restore / Delete | ✅ Built |
| Star / Favorites | ✅ Built |
| Folders | ✅ Built |
| Tags | ✅ Built |
| Search (name/tags text index) | ✅ Built |
| Recent boards | ✅ Built |
| Share by email with roles (viewer/editor/owner) | ✅ Built |
| Invitations inbox | ✅ Built |

**Does** — The dashboard layer: everything you do to boards *as objects* — organize them into folders, tag them, star favorites, archive stale ones, and share them with teammates at specific roles.

**Why we need it** — Once a user has more than a handful of boards, findability and organization become the product. This is the Notion/Linear-style home base.

**Before → After** — Before: a flat, unsearchable list of boards that becomes unusable at scale. After: folders, tags, search, and favorites make a hundred boards navigable in seconds.

**Why build it** — Organization is what makes the tool sticky for teams. Sharing + roles is the on-ramp to collaboration (§9) and the multiplayer network effect.

---

## 11. Presentation Mode

| Feature | Status |
|---|---|
| Board → slides | 🟡 Partial (`PresentationMode.tsx` exists) |
| Slide navigation | 🟡 Partial |
| Presentation-follow (audience sees presenter's view) | ✅ Built |
| Fullscreen | 🟡 Partial |
| **Laser pointer** | 🟡 Partial (fade pen exists, not wired as presenter laser) |
| **Focus mode** | ⬜ Planned |
| **Presenter notes** | ⬜ Planned |

**Does** — Turns a board into a walkthrough: define slide framings, step through them, and have remote viewers' cameras follow the presenter automatically.

**Why we need it** — Architecture diagrams are *presented* — in design reviews, standups, interviews. A dedicated mode beats screen-sharing a cluttered editor.

**Before → After** — Before: you screen-share the whole editor with toolbars and clutter, and manually pan/zoom while narrating. After: clean full-screen slides, arrow-key navigation, and the audience's view snaps to yours.

**Why build it** — The follow-sync core already works. Finishing presenter notes, a true laser pointer, and focus mode makes this a headline feature for the "present architecture" use case in the vision.

---

## 12. Export

| Feature | Status |
|---|---|
| PNG | ✅ Built |
| SVG | ✅ Built |
| JSON (scene) | ✅ Built |
| Markdown digest | ✅ Built |
| SQL DDL (from ERD) | ✅ Built |
| **PDF** | ⬜ Planned |

**Does** — Serializes the board out to portable formats — raster (PNG), vector (SVG), data (JSON), docs (Markdown), and schema (SQL).

**Why we need it** — Diagrams don't live only in the app. They go into docs, PRs, wikis, and presentations. Export is how the work leaves the tool.

**Before → After** — Before: your diagram is trapped in the editor; sharing means screenshots. After: one-click export to whatever the destination needs — crisp SVG for docs, JSON for backup, SQL for migrations.

**Why build it** — Export is table-stakes for adoption in an engineering org. The one spec gap is **PDF** (multi-page, print-ready) — valuable for design docs and RFCs.

---

## 13. Import

| Feature | Status |
|---|---|
| JSON (scene restore) | ✅ Built |
| Image (as element) | ✅ Built |
| **SVG import** | ⬜ Planned |
| **Markdown import** | ⬜ Planned |

**Does** — Brings external content in: restore a JSON scene, drop an image onto the canvas, and (planned) parse SVG or Markdown into editable elements.

**Why we need it** — Users have existing assets. Import lowers the switching cost from other tools and lets diagrams start from real material instead of a blank canvas.

**Before → After** — Before: to use an existing diagram you rebuild it by hand. After: import the JSON/SVG/image and keep working.

**Why build it** — Round-tripping (export *and* import) is what makes DiagramOS a place work *lives*, not just a place it's created once. SVG/Markdown import are the missing halves.

---

## 14. Board Analytics

| Feature | Status |
|---|---|
| Objects count | ✅ Built |
| Collaborators | ✅ Built |
| Board activity (capped audit trail) | ✅ Built |
| Version count | ✅ Built |
| Comments count | ✅ Built |
| Exports count | 🟡 Partial |
| **Most-edited area** | ⬜ Planned |
| **Session duration** | ⬜ Planned |

**Does** — Surfaces metrics about a board — how big it is, who's on it, how active it's been, and (planned) where the most editing energy is concentrated and how long sessions run.

**Why we need it** — For team leads and power users, analytics answer "is this board alive, who owns the churn, and what part of the system is under active design?"

**Before → After** — Before: a board is an opaque artifact with no sense of its own history or hotspots. After: an analytics panel shows activity, contributors, and version cadence at a glance.

**Why build it** — Analytics deepen the "workspace" feel and inform product decisions. The heatmap-style **most-edited area** is the standout planned item — it visualizes design focus spatially.

---

## 15. Version History

| Feature | Status |
|---|---|
| Undo / Redo (session) | ✅ Built |
| Named version snapshots | ✅ Built |
| Restore version (auto-backup before restore) | ✅ Built |
| Timeline (list of versions) | ✅ Built |
| **Diff viewer** (visual before/after between versions) | 🟡 Partial |

**Does** — Captures full immutable scene snapshots you can label, browse on a timeline, and restore — with a safety auto-backup taken right before any restore so a restore is itself undoable.

**Why we need it** — Design is iterative and sometimes wrong. Being able to jump back to "the version before we split the monolith" removes the fear of experimenting.

**Before → After** — Before: undo only reaches back within the current session; close the tab and history is gone. After: durable, named checkpoints you can return to days later.

**Why build it** — Version history is trust infrastructure — it makes bold edits safe. The gap is a real **diff viewer** that visually highlights what changed between two versions, not just a restore button.

---

## 16. Comments

| Feature | Status |
|---|---|
| Comments (element-anchored or free-floating pins) | ✅ Built |
| Threads (replies) | ✅ Built |
| @mentions | ✅ Built |
| Resolve | ✅ Built |
| Notifications (mention/comment/invite/share) | ✅ Built |

**Does** — Lets users discuss the diagram *in place*: pin a comment to a specific node or a free canvas location, reply in threads, @mention teammates (who get notified), and resolve when done.

**Why we need it** — Feedback belongs next to the thing it's about. Threaded, anchored comments beat a separate Slack thread where nobody knows which box "the gateway" refers to.

**Before → After** — Before: review feedback lives in a disconnected chat; context is lost. After: "why is this synchronous?" is pinned directly to the connector in question, threaded, and resolvable.

**Why build it** — Comments turn a diagram into a conversation surface — the async complement to realtime collaboration. Mentions + notifications pull the right people back in.

---

## 17. Search

| Feature | Status |
|---|---|
| Board search (name/tags) | ✅ Built |
| **Global search** (across all content types) | 🟡 Partial |
| Search shapes/elements | ⬜ Planned |
| Search comments | ⬜ Planned |
| Search templates | ⬜ Planned |

**Does** — Finds things by keyword. Today: boards by name/tag. Planned: a unified search across boards, shapes, comments, and templates.

**Why we need it** — As content grows, memory fails. Search is the fastest path from "I know we diagrammed the payment flow somewhere" to actually opening it.

**Before → After** — Before: you hunt through folders trying to remember where something is. After: type "payment," get the board, the sticky note, and the comment that mention it.

**Why build it** — Global search is a retention multiplier — it makes accumulated work findable, which makes the tool worth accumulating work in. Extends naturally into the command palette (§18).

---

## 18. Command Palette

| Feature | Status |
|---|---|
| Ctrl/Cmd+K palette (`CommandPalette`) | ✅ Built |
| Command actions | ✅ Built |
| Shortcut discovery | 🟡 Partial |
| Everything-searchable (boards/elements/commands unified) | 🟡 Partial |

**Does** — A Raycast/Linear-style Ctrl+K launcher: type to run any command, jump to any board, or trigger any tool without hunting through menus.

**Why we need it** — Power users live on the keyboard. A command palette is the single fastest interface for a feature-dense app, and it makes deep features discoverable.

**Before → After** — Before: features are buried in nested menus you have to memorize the location of. After: press Ctrl+K, type three letters, done.

**Why build it** — It's the "feels premium / feels like Linear" signal, and it scales gracefully — every new feature can register a command instead of adding UI chrome. Wiring global search (§17) into it is the next step.

---

## 19. Keyboard Shortcuts

| Feature | Status |
|---|---|
| Figma-style shortcut set (`useCanvasShortcuts.ts`) | ✅ Built |
| Platform-aware mod key (Cmd vs Ctrl) | ✅ Built |
| Shortcuts reference dialog | ✅ Built |

**Does** — Professional, Figma-parity keyboard shortcuts for every frequent action — tool switching, undo/redo, zoom, duplicate, group, delete — with a discoverable cheat-sheet dialog.

**Why we need it** — Speed. Reaching for a toolbar on every action is the difference between a tool pros use daily and one they abandon.

**Before → After** — Before: mouse-driven, slow, RSI-inducing. After: fluent keyboard-first editing that matches the muscle memory users already have from Figma.

**Why build it** — Shortcuts are cheap to add and disproportionately loved by the target audience (developers). Platform-aware labels (Cmd on Mac, Ctrl on Windows) show the polish.

---

## 20. Request Flow Simulation

| Feature | Status |
|---|---|
| Animated connectors (marching ants) | ✅ Built |
| **Packet/request animation along a path** | ✅ Built (feature-1) |
| **Multi-hop flow playback** (client → gateway → service → DB) | ✅ Built (feature-1) |
| **Start-from-selected-node** origin | ✅ Built (feature-1) |
| **Latency / failure annotation** | ⬜ Planned |

> **Implemented (feature-1 — see [`feature-1.md`](./feature-1.md)).** Play/stop via the "Simulate flow" dock (top-center, appears once the board has connectors). A pure BFS planner (`utils/flowSimulation.ts`) turns the typed-connector graph into ordered *waves* — sources (no incoming edge) fire first, then propagate outward hop by hop. Tokens animate along the exact same bezier curves as the connectors (`connectorGeometry` in `geometry.ts`, now shared), positioned imperatively in one rAF loop (`canvas/FlowSimulationLayer.tsx`) — zero React re-renders per frame, zero cost when idle, and `listening={false}` so it never touches input. Select a single node before playing to make it the request origin. Frontend-only: no schema, persistence, or network change → no new attack surface.

**Does** — The headline "wow" feature from the vision: play a request as it travels through the architecture — a packet animating hop-by-hop across typed connectors, so a static diagram becomes a living trace.

**Why we need it** — It's what makes DiagramOS *teach*. Watching a request flow client → CDN → gateway → service → cache → DB explains a system better than any static picture, and it's unique among diagramming tools.

**Before → After** — Before: you narrate the request path by hand, pointing at boxes. After: press play and the request animates through the real diagram, showing order, fan-out, and dependencies.

**Why build it** — Biggest differentiator remaining. The foundation exists (typed connectors that know their endpoints + animated dash rendering); what's missing is a traversal engine that walks the connector graph and animates a token along it. High effort, high payoff.

---

## 21. Performance & Scale

| Feature | Status |
|---|---|
| Viewport culling (`CULL_PADDING=300`) | ✅ Built |
| Wheel-event rAF batching | ✅ Built |
| One-gesture-one-undo (`skipHistory` mid-drag) | ✅ Built |
| Autosave reference-equality short-circuit | ✅ Built |
| Bulk upsert-and-prune persistence | ✅ Built |
| Single-flight token refresh | ✅ Built |
| Structural-sharing undo stack | ✅ Built |
| Target: 10,000+ objects smoothly | 🟡 Partial (degrades zoomed-fully-out) |

**Does** — The invisible engineering that keeps the canvas smooth: only render what's on-screen, collapse input bursts to one update per frame, snapshot history cheaply, and persist the whole scene in one batched write.

**Why we need it** — A whiteboard that stutters at 500 elements is unusable for real architecture (which easily hits thousands). Performance *is* a feature here.

**Before → After** — Before: naive rendering redraws every off-screen node every frame; a 100Hz trackpad fires 100 state updates/sec; a 2s drag creates 120 undo steps. After: culling, rAF batching, and single-snapshot commits keep it at 60fps with sane memory.

**Why build it** — These patterns are already in place and documented in `ARCHITECTURE.md` §4. The remaining scale ceiling is a fully-zoomed-out view of a 10k-element board (culling can't help when everything's on screen) — addressable with level-of-detail rendering or tile caching.

---

## 22. Backend Platform

| Feature | Status |
|---|---|
| REST API (Express, thin controllers → services → repositories) | ✅ Built |
| Socket.io realtime server | ✅ Built |
| Input validation (express-validator) | ✅ Built |
| Centralized error handling | ✅ Built |
| Winston logging | ✅ Built |
| Background jobs (BullMQ email queue, inline fallback) | ✅ Built |
| Redis cache (optional) | 🟡 Partial (used as BullMQ connection; caching skipped when absent) |
| File storage (Google Drive service account) | ✅ Built (spec said Cloudinary — swapped) |
| Rate limiting | ✅ Built |

**Does** — The server foundation: a clean layered API (controller → service → repository → model), a realtime relay, validation/error/logging middleware, background job processing, file uploads, and caching.

**Why we need it** — Every user-facing feature rides on this. The layered architecture (Repository + Service + DTO patterns) is what keeps the codebase maintainable as features multiply.

**Before → After** — Before: business logic tangled into route handlers, no validation, errors leaking stack traces. After: thin controllers, testable services, validated input, structured logs, and jobs that don't block requests.

**Why build it** — This is the load-bearing structure. Two spec deltas worth noting: storage uses **Google Drive** instead of the spec's Cloudinary (works today), and **Redis caching** is optional — present as a BullMQ connection but not yet used as a read cache. Adding real caching is a scale lever for later.

---

## 23. Security

| Feature | Status |
|---|---|
| Helmet (secure headers) | ✅ Built |
| Rate limiting (global + auth) | ✅ Built |
| CORS | ✅ Built |
| Input validation (envelope-level) | ✅ Built |
| JWT + refresh-token rotation | ✅ Built |
| Refresh-token reuse detection | ✅ Built |
| httpOnly refresh cookies, in-memory access tokens | ✅ Built |
| Socket join access re-check + role-gated relay | ✅ Built |
| Passwords/secrets hashed at rest (`select:false`) | ✅ Built |
| **XSS sanitization of user text/markdown** | 🟡 Partial (verify on Markdown block render) |

**Does** — Defense in depth: secure headers, request throttling, strict auth token lifecycle, permission checks on both REST *and* sockets, and hash-at-rest for every secret.

**Why we need it** — Boards contain proprietary architecture — genuinely sensitive. A leak or takeover isn't a cosmetic bug; it's a trust-ending event.

**Before → After** — Before: guessable board ids join live rooms; stolen tokens grant silent long-term access; secrets sit in plaintext. After: socket joins re-check access, rotated tokens catch reuse, and secrets are hashed and query-excluded by default.

**Why build it** — Security is non-negotiable for an engineering tool teams put their real systems into. One thing to verify as **Markdown block** (§3) lands: sanitize rendered HTML to prevent stored XSS, since Markdown can carry scripts.

---

## 24. Gap Summary — what's left to build

Everything below is in `plan.txt` but not yet complete. Rough priority order by impact:

### High impact (headline differentiators)
- ✅ **Request Flow Simulation** (§20) — **DONE (feature-1).** Animates a request hop-by-hop across the connector graph. Remaining sub-item: latency/failure annotation.
- ✅ **Flowchart Mode** (§8) — **DONE (feature-3).** Process/decision/terminator/IO nodes + swimlanes. Loops & decision trees compose from decision nodes + connectors.
- ✅ **SQL Import / Reverse Engineer** (§7) — **DONE (feature-2).** Parses SQL into editable ER tables + FK connectors; DB designer is now bidirectional.

### Medium impact (rounding out core promises)
- 🟡 **Presentation Mode** finish (§11) — presenter notes, true laser pointer, focus mode.
- 🟡 **Version diff viewer** (§15) — visual before/after between snapshots.
- 🟡 **Global search** (§17) — unify boards, elements, comments, templates; wire into the command palette.
- ⬜ **PDF export** (§12) + **SVG/Markdown import** (§13).
- ⬜ **Markdown block** & **Video** & **Bezier curve** & **Circle** tools (§3).
- 🟡 **Live code block** completion (§6) — full language coverage, collapse/expand, robust highlighter.

### Lower impact (polish & scale)
- ⬜ **Rulers** (§2).
- 🟡 **Analytics**: most-edited-area heatmap + session duration (§14).
- 🟡 **Redis read caching** (§22) — currently only a BullMQ connection.
- 🟡 **Level-of-detail rendering** for zoomed-out 10k-element boards (§21).
- 🟡 **XSS sanitization** for Markdown rendering (§23).

---

*Generated from `plan.txt` (master spec), `ARCHITECTURE.md` (built-state deep dive), and `README.md`. Status tags reflect the codebase as inspected on 2026-07-09. Re-verify a feature's status before starting work on it — the code is the source of truth.*
