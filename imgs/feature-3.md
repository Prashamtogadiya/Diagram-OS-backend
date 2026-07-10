# Feature-3 — Flowchart Mode

**What:** Dedicated flowchart shapes — **Process**, **Decision**, **Start/End (terminator)**, **Input/Output** — plus **Swimlane** lane containers. Rounds DiagramOS out from an architecture tool into a general engineering-diagram tool.
**Ledger ref:** §8 in [`FUNCTIONALITIES.md`](./FUNCTIONALITIES.md).
**Scope:** New element types (frontend + backend type parity). Backend `element.type` is a plain `String` (schemaless `style`/`data`), so **no DB migration** and no new server logic.
**Verified:** `npm run build` (frontend) + `npm run typecheck` (backend) clean. TypeScript switch-exhaustiveness forced every new type to be handled in the renderer.

---

## How to use

1. Toolbar has a new flowchart group: **Process · Decision · Start/End · Input/Output · Swimlane**.
2. Drag to size a flowchart node; double-click to type its label.
3. Wire nodes with the existing **Connector** tool — decision branches, loops, and decision trees are built from decision nodes + labeled connectors.
4. **Swimlane** drops a titled, multi-lane background container (sits behind content like a frame); double-click its header to rename.

---

## Files changed

### Edited files (8)

| File | Change |
|---|---|
| `frontend/src/types/element.ts` | Added `flow-process` / `flow-decision` / `flow-terminator` / `flow-io` / `swimlane` to `ElementType`; added `lanes?: number` to `ElementData`. |
| `backend/src/types/index.ts` | Same 5 types added to the backend `ElementType` union (parity; server still stores them opaquely). |
| `frontend/src/features/editor/store/canvasStore.ts` | Added the 5 new tool names to the `Tool` union. |
| `frontend/src/features/editor/utils/elementFactory.ts` | `shapeForTool` cases for the 4 flow nodes (drag-to-size, editable label); new `createSwimlane()` (click-to-place container behind content). |
| `frontend/src/features/editor/canvas/ElementRenderer.tsx` | Render cases: process (rounded rect), terminator (stadium), decision (diamond), io (parallelogram), swimlane (lanes + title header). Centered editable labels. |
| `frontend/src/features/editor/canvas/TextEditOverlay.tsx` | Swimlane edits its `label` (compact title box); flow nodes edit `text`. |
| `frontend/src/features/editor/toolbar/Toolbar.tsx` | New flowchart tool group + icons. |
| `frontend/src/features/editor/canvas/CanvasStage.tsx` | Swimlane click-to-place; flow nodes + swimlane added to the double-click-to-edit and paint-fill lists; import `createSwimlane`. |
| `frontend/src/features/editor/utils/exporters.ts` | SVG export cases so flowchart shapes export (process/terminator/swimlane → rect, decision/io → polygon). |

*(9 files total; the last two rows are additive cases, not behavior changes.)*

---

## Shape geometry (`ElementRenderer.tsx`)

| Type | Geometry |
|---|---|
| `flow-process` | Rounded rectangle (`cornerRadius: 12`) |
| `flow-terminator` | Stadium — rectangle with `cornerRadius = height / 2` |
| `flow-decision` | Diamond (`Line` closed, 4 points) |
| `flow-io` | Parallelogram — skew = `min(width * 0.2, 28)` |
| `swimlane` | Container rect + `lanes-1` dashed dividers + title header strip |

All flow nodes render a centered, word-wrapped, ellipsis-truncated label (`el.data.text`), colored from the stroke (falling back to slate on a hollow shape). Labels are `listening={false}` so they never intercept pointer events.

---

## Diff summary

### `types/element.ts` + `backend/src/types/index.ts`

```diff
  | 'connector'
+ | 'flow-process'
+ | 'flow-decision'
+ | 'flow-terminator'
+ | 'flow-io'
+ | 'swimlane';
```

### `elementFactory.ts`

```diff
+ case 'flow-process':
+ case 'flow-decision':
+ case 'flow-terminator':
+ case 'flow-io':
+   return { ...base(tool, x, y), style: { ...DEFAULT_STYLE, fontFamily: 'Inter', fontSize: 14 }, data: { text: '' } };

+ export const createSwimlane = (x, y, index): CanvasElement => ({
+   ...base('swimlane', x, y), width: 900, height: 520, zIndex: -1000 + index,
+   style: { ...DEFAULT_STYLE, stroke: '#94a3b8', fill: 'transparent', strokeWidth: 1.5, cornerRadius: 10 },
+   data: { label: `Swimlane ${index}`, lanes: 3, text: '' },
+ });
```

### `Toolbar.tsx`

```diff
+ [
+   { tool: 'flow-process',    icon: <RectangleHorizontal />, label: 'Process' },
+   { tool: 'flow-decision',   icon: <GitBranch />,           label: 'Decision' },
+   { tool: 'flow-terminator', icon: <Circle />,              label: 'Start / End' },
+   { tool: 'flow-io',         icon: <Shapes />,              label: 'Input / Output' },
+   { tool: 'swimlane',        icon: <Columns3 />,            label: 'Swimlane' },
+ ],
```

---

## Design guarantees

**No ruined logic** — purely additive new element/tool types. Existing shapes, store, undo/history, autosave, realtime, and persistence are untouched. New nodes ride the same drag-to-size → single-history-commit → autosave path as `rect`. Backend needs no migration (schemaless `data`; `type` is a free `String`).

**Smoothness / optimization** — flow nodes are single Konva shapes + a non-listening label (memoized like every element, so they only re-render when their own object changes). Swimlane lane dividers are static `Line`s. No new per-frame work.

**No vulnerabilities** — no backend logic, no new input/validation surface, no network paths. TS exhaustiveness guaranteed every new type is rendered (no undefined-render gaps).

---

## Follow-up — toolbar decluttered

Adding the flowchart group pushed the bar to 24 tool buttons. `Toolbar.tsx` was reworked into a **compact primary bar + an expandable tray**:

- **Primary bar (always visible):** undo/redo · select/hand · rect/ellipse/diamond/line/arrow · pencil/text/sticky · connector/eraser/comment · a caret. (16 buttons)
- **Tray (caret at the end):** triangle · highlighter/fade/paint · frame/code · the 5 flowchart tools. Opens *above* the bar; its open/closed state is **persisted per device** (`localStorage`), and the caret highlights when the active tool lives in the tray.

Every trayed tool also gained a **keyboard shortcut**, so hiding is purely visual, never a speed cost:

| Tool | Key | Tool | Key |
|---|---|---|---|
| Triangle | `⇧T` | Flowchart: Process | `1` |
| Highlighter | `⇧P` | Flowchart: Decision | `2` |
| Vanishing highlighter | `⇧H` | Flowchart: Start/End | `3` |
| Code block | `⇧C` | Flowchart: Input/Output | `4` |
| | | Swimlane | `5` |

Wired in `useCanvasShortcuts.ts` and listed in `KeyboardShortcutsDialog.tsx`. (An earlier attempt used per-family flyout carets; that read as visual noise and was replaced by this single-tray approach.)

## Not included (future §8 work)
- Per-lane labels inside a swimlane (currently a single title header).
- Auto-branch labels ("Yes"/"No") auto-attached to a decision node's outgoing connectors (today set manually on the connector).
