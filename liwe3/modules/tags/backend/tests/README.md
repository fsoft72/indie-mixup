# Tags Module Test Suite

All the Vitest suites run against a real in-memory SQLite database (`node:sqlite` through Drizzle `sqlite-proxy`), built from the generated `sql/tags.sql`. No database mock is used.

| File                  | What it covers                                                               |
| --------------------- | ---------------------------------------------------------------------------- |
| `methods.test.ts`     | Every `tags_*` method: behavior, validation, error codes, domain isolation   |
| `call-events.test.ts` | The `tags.call.*` events (domain scoped lookups, forwarding calls, chunking) |
| `route-gates.test.ts` | The generated route gates (logged user, admin endpoints, anonymous caller)   |
| `helpers.ts`          | `newDb()`, `makeCtx( db, user )`, the `USER_A` / `USER_B` test users         |
| `sqlite-db.ts`        | The in-memory SQLite database wired to Drizzle                               |
| `restest/`            | ResTest suite of the HTTP API, run against `wrangler dev` (D1)               |

Run them:

```bash
cd liwe3/modules/tags/backend && pnpm test
./scripts/rt.sh liwe3/modules/tags/backend/tests/restest/all.json   # from the repo root, with wrangler dev running
```
