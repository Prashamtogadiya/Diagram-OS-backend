# Feature-1 — Request Flow Simulation

**What:** Animate a request hop-by-hop across the smart-connector graph. Static architecture → live request trace.
**Ledger ref:** §20 in [`FUNCTIONALITIES.md`](./FUNCTIONALITIES.md).
**Scope:** Frontend only. No backend, schema, persistence, or network change → **no new attack surface**.
**Verified:** `npm run build` (tsc strict + vite) clean · planner graph logic unit-tested (chains, cycles, fan-out, dangling, empty, start-from-selection).

---

## How to use

1. Board needs ≥1 connector — then a **"Simulate flow"** pill appears top-center.
2. Click it → glowing tokens travel the connectors, wave by wave (sources first, then outward: client → gateway → service → DB).
3. Optional: select a single node **before** playing → it becomes the request origin (only its downstream animates).
4. Speed toggle (0.5× / 1× / 2×) shows while playing. Stop button ends it.
5. Auto-stops on entering presentation mode and on leaving the board.

---

## Files changed

### New files (4)

| File | Purpose |
|---|---|
| `frontend/src/features/editor/utils/flowSimulation.ts` | Pure BFS planner. Turns the connector graph into wave-ordered `FlowEdge[]`. Side-effect free. |
| `frontend/src/features/editor/store/flowStore.ts` | Isolated Zustand store (`active` / `speed`). Deliberately separate from `canvasStore` so playback never touches history / autosave / realtime. |
| `frontend/src/features/editor/canvas/FlowSimulationLayer.tsx` | Konva overlay. Imperative rAF token animation (no per-frame React re-render). `listening={false}`. |
| `frontend/src/features/editor/toolbar/SimulationControl.tsx` | Play / stop / speed pill. Hidden until the board has connectors. |

### Edited files (4)

| File | Change |
|---|---|
| `frontend/src/features/editor/utils/geometry.ts` | **Added** shared `connectorGeometry()` + `pointOnCubic()` helpers (+ `Point` / `ConnectorGeometry` types). |
| `frontend/src/features/editor/canvas/ConnectorRenderer.tsx` | **Refactored** to call `connectorGeometry()` — removed the inlined bezier math (identical output). Import swapped `anchorToward, elementBounds` → `connectorGeometry`. |
| `frontend/src/features/editor/canvas/CanvasStage.tsx` | **+2 lines**: import `FlowSimulationLayer`, mount it inside `<Stage>` after the element layer. |
| `frontend/src/features/editor/EditorPage.tsx` | Mount `<SimulationControl />`; stop simulation on unmount and on entering presentation. |

---

## Diff summary

### `geometry.ts` — new shared helpers (additive)

```ts
export interface Point { x: number; y: number; }
export interface ConnectorGeometry { start: Point; c1: Point; c2: Point; end: Point; }

// n8n-style cubic-bezier routing between two elements' facing borders.
// Single source of truth shared by connector render, authoring preview, flow sim.
export const connectorGeometry = (from: CanvasElement, to: CanvasElement): ConnectorGeometry => { … };

// Position on a cubic bezier at t ∈ [0,1].
export const pointOnCubic = (p0, c1, c2, p3, t): Point => { … };
```

### `ConnectorRenderer.tsx` — DRY refactor (behavior unchanged)

```diff
- import { anchorToward, elementBounds } from '../utils/geometry';
+ import { connectorGeometry } from '../utils/geometry';

-   const fromBounds = elementBounds(from);
-   const toBounds = elementBounds(to);
-   const fromCenter = { … };
-   const toCenter = { … };
-   const start = anchorToward(from, toCenter);
-   const end = anchorToward(to, fromCenter);
-   const dx = end.x - start.x;
-   const dy = end.y - start.y;
-   const reach = Math.min(140, Math.max(40, Math.hypot(dx, dy) * 0.4));
-   const horizontal = Math.abs(dx) >= Math.abs(dy);
-   const c1 = horizontal ? { … } : { … };
-   const c2 = horizontal ? { … } : { … };
+   const { start, c1, c2, end } = connectorGeometry(from, to);
```

### `flowSimulation.ts` — planner core

```ts
export const EDGE_MS = 900;                         // ms per hop
export interface FlowEdge { connectorId; from; to; kind; color; wave; }
export interface FlowPlan  { edges: FlowEdge[]; maxWave; totalMs; }

// BFS: an edge's `wave` = its source node's distance from a request origin.
// Origins = explicit selected node → else nodes with no incoming edge → else
// (pure cycle) an arbitrary node. Node level fixed on first visit → cycles terminate.
export function buildFlowPlan(elements, startId?): FlowPlan { … }
```

### `CanvasStage.tsx` — mount overlay

```diff
+ import { FlowSimulationLayer } from './FlowSimulationLayer';

          </Layer>
+
+         <FlowSimulationLayer />
+
          <FadingInkLayer ref={fadeInkRef} />
```

### `EditorPage.tsx` — control + lifecycle guards

```diff
+ import { SimulationControl } from './toolbar/SimulationControl';
+ import { useFlowStore } from './store/flowStore';

+ // Stop simulation when leaving the board (flow store is a module singleton).
+ useEffect(() => () => useFlowStore.getState().stop(), []);

- onPresent={() => setPresenting(true)}
+ onPresent={() => { useFlowStore.getState().stop(); setPresenting(true); }}

          {!readOnly && (isDrawTool ? <DrawOptionsPanel /> : <StylePanel />)}
+         <SimulationControl />
          <ZoomControls />
```

---

## Design guarantees

**No ruined logic** — purely additive. Element model, store, undo/history, autosave, realtime relay, sockets untouched. `flowStore` is a separate singleton. The `ConnectorRenderer` refactor is math-identical (same `140/40/0.4` reach constants), confirmed by a clean typecheck + build.

**Smoothness / optimization**
- One `requestAnimationFrame` loop; tokens moved imperatively (`node.position()` / `node.opacity()`) like the existing animated-dash connectors → **no React re-render per frame**.
- Loop only exists while `active` → **zero cost on an idle board**.
- Tokens kept constant on-screen size via `scale({ x: 1/viewport.scale })`.
- Live element positions read per frame → dragging a node mid-simulation reroutes its tokens for free.
- Easing (`easeInOut`) + sine opacity fade for a natural comet feel.

**No vulnerabilities** — frontend-only view feature. Nothing persisted or broadcast; no backend/schema/auth/validation surface added. Overlay is `listening={false}` → cannot intercept edits, selection, or any tool.

---

## Not included (future §20 work)
- Latency / failure annotation on edges (e.g. a red pulse for a failing hop, per-hop timing labels).
