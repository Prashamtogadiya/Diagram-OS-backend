# Feature-2 — SQL Import / Reverse Engineer

**What:** Paste `CREATE TABLE` DDL → get ER `table` elements laid out in a grid, with foreign keys drawn as `db` connectors. Completes the database-designer round-trip (it already *generated* SQL; now it *reads* it too).
**Ledger ref:** §7 in [`FUNCTIONALITIES.md`](./FUNCTIONALITIES.md).
**Scope:** Frontend only. Pure string parsing — no `eval`, no network. Input bounded (≤100 tables, ≤60 cols/table) → safe against pathological paste. **No new attack surface.**
**Verified:** `npm run build` clean · parser unit-tested against `DECIMAL(10,2)` (comma-in-parens), schema-qualified names, MySQL backticks, inline `REFERENCES`, table-level `PRIMARY KEY` / `FOREIGN KEY` / `UNIQUE`.

---

## How to use

1. Editor top bar → **Export/Import** menu (download icon) → **Import** → **SQL schema**.
2. Paste `CREATE TABLE` statements (or click **Use example**).
3. **Import** → tables appear near the viewport center, FK relationships wired as connectors, imported tables selected.
4. One undo (`Ctrl/Cmd+Z`) removes the whole import as a single step.

---

## Files changed

### New files (2)

| File | Purpose |
|---|---|
| `frontend/src/features/editor/utils/sqlImport.ts` | Pure parser: `CREATE TABLE` → `{ elements, tableCount }`. Paren-depth scanning, top-level comma splitting, PK/FK/index detection, FK connector building, grid layout. |
| `frontend/src/features/editor/ImportSqlDialog.tsx` | Paste-SQL dialog (Textarea + example + Import), drops the parsed scene at viewport center. |

### Edited files (1)

| File | Change |
|---|---|
| `frontend/src/features/editor/EditorTopBar.tsx` | Import menu → **SQL schema** item; `sqlOpen` state; render `<ImportSqlDialog>` (non-guest). Added `Database` icon import. |

---

## Parser design (`sqlImport.ts`)

- **Comment stripping** — removes `-- line` and `/* block */` before parsing.
- **Table extraction** — regex finds `CREATE TABLE [IF NOT EXISTS] name (`, then a manual **paren-depth scan** finds the matching close paren. This is why a column type like `DECIMAL(10,2)` (which contains a comma *and* parens) doesn't corrupt the parse.
- **Body split** — `splitTopLevel()` splits column/constraint defs on **depth-0 commas only**.
- **Per-def classification** — a `CONSTRAINT name` prefix is stripped first, then:
  - `PRIMARY KEY (…)` → mark those columns primary
  - `FOREIGN KEY (…) REFERENCES t` → mark FK + record the ref
  - `UNIQUE/INDEX/KEY (…)` → mark those columns indexed
  - otherwise → a column: `name TYPE(…) flags`, with inline `PRIMARY KEY`, `UNIQUE`, and `REFERENCES t(col)` honored.
- **Connectors** — one `kind: 'db'` connector per unique `(fromTable → refTable)` foreign-key pair; self-refs and duplicates de-duped.
- **Layout** — tables placed in a 3-wide grid (`320×300` spacing) anchored at the viewport center.
- **Safety caps** — `MAX_TABLES = 100`, `MAX_COLUMNS = 60`.

```ts
export interface SqlImportResult { elements: CanvasElement[]; tableCount: number; }
// @throws if no CREATE TABLE statements are found.
export function importSql(sql: string, originX: number, originY: number): SqlImportResult;
```

---

## Diff summary

### `EditorTopBar.tsx`

```diff
+ import { ImportSqlDialog } from './ImportSqlDialog';
+ import { Database } from 'lucide-react';   // (added to existing import list)

+ const [sqlOpen, setSqlOpen] = useState(false);

          <DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
            <Upload /> JSON / image file
          </DropdownMenuItem>
+         <DropdownMenuItem onClick={() => setSqlOpen(true)}>
+           <Database /> SQL schema
+         </DropdownMenuItem>

+ {!guest && <ImportSqlDialog open={sqlOpen} onOpenChange={setSqlOpen} />}
```

---

## Design guarantees

**No ruined logic** — additive. Reuses the existing `table` element and `db` connector types; imported elements flow through the normal `upsertElements` path (one history snapshot, one autosave, one socket broadcast). Nothing in the existing export/import or persistence code changed behavior.

**Smoothness / optimization** — parse is one synchronous pass over the pasted text; import is a single batched `upsertElements` (not per-table), so it's one store mutation + one redraw regardless of table count.

**No vulnerabilities** — pure regex/string parsing, no code execution, no network. Bounded input. Rendering path unchanged.

---

## Not included (future §7 work)
- Column-level relationship anchoring (connectors currently attach table→table, not column→column).
- Dialect-specific niceties (ENUM value capture, composite-type columns).
