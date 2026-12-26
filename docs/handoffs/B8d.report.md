# B8d Report

**Status:** blocked

## Done
Implemented shared local identity resolution and fail-closed explicit CLI scope handling; updated requested docs and isolated tests. Build passed. Required regression run blocked by Pi slow-server assertion; no assertions weakened.

## Files
- `src/project-scope.ts`, `src/mem.ts` — resolver distinguishes recognizable-checkout Git failure; CLI explicit scopes reject resolver/config errors.
- `test/project-scope.test.ts`, `test/mem.test.ts` — same-basename, shared identity, broken-Git fixtures.
- `test/mcp.test.ts`, `test/agent-start.test.ts` — shared `project:compartido` scenarios.
- `docs/inicio-agentes.md`, `docs/cliente-mem.md`, `docs/mcp.md` — documented behavior.
- `dist/` — rebuilt.

## Existing
- Read: resolver, CLI, MCP tools, package scripts, relevant tests and three requested docs.
- Reused/preserved: HTTP/SQLite fixtures and assertions. Pre-existing changes in `docs/project.md`, `src/mcp/tools.ts`, and `test/pi-context.test.ts` were not edited.

## Attempts
- `npm run build` — failed once (`test/mem.test.ts(80,24): Cannot find name 'root'`); corrected fixture variable to `dir`; next build passed.
- `npm_config_cache=/tmp/flucastr-b8-cache-ONQm5P/cache node --test dist/test/pi-context.test.js` — failed: slow-server request count was 0, expected 1.
- Required suite command below — same Pi failure; stopped retrying.

## Evidence
- Scenario: configured clones share identity; same-name defaults remain; general included, unrelated scope excluded; MCP proposal/context exercised.
  - Command: `npm_config_cache=/tmp/flucastr-b8-cache-ONQm5P/cache node --test dist/test/mem.test.js dist/test/mcp.test.js dist/test/agent-start.test.js dist/test/pi-context.test.js dist/test/project-scope.test.js`
  - Result: mem, MCP, agent and scope tests passed (21 total); Pi failed.
- Scenario: explicit scope works outside Git and fails closed in broken checkout.
  - Command: same required suite command.
  - Result: CLI/resolver fixtures and MCP outside-Git case passed; isolated fixtures cleaned in `finally` blocks.
- Scenario: build and required regression tests.
  - Command: `npm run build`; then required suite command above.
  - Result: build passed; suite blocked by Pi assertion.

## Deviations
Requested docs already had broader identity edits in the working tree; retained and clarified. Pi remains blocked: observed 0 requests where its existing slow-server test expects 1; no Pi assertion/code changed here.
