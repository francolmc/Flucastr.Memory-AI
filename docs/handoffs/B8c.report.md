# B8c Report

**Status:** completed

## Done
Validated shared project identity across isolated repositories using real HTTP/SQLite fixtures and synthetic tokens. Added CLI/MCP cross-clone tests and exercised local scope through Claude SessionStart/Pi pipelines. Fixtures and temporary databases are cleaned in `finally` blocks.

## Files
- `test/mem.test.ts` — CLI shared-scope and isolation test.
- `test/mcp.test.ts` — MCP shared-scope and rejection test.
- `test/agent-start.test.ts` — SessionStart with distinct-name repositories sharing local scope.
- `test/pi-context.test.ts` — Pi pipeline with local scope configured.
- `docs/inicio-agentes.md` — clarified local-scope resolution.
- `docs/handoffs/B8c.report.md` — report.

## Existing
- Read: scope resolver, CLI/MCP code, relevant tests, `package.json`, scope docs.
- Reused/preserved: existing resolver, real HTTP/SQLite and simulated-provider pipelines, failure/policy tests. Pre-existing edits retained. `docs/project.md` was modified before this task and left untouched.

## Attempts
- Required build/test command initially failed compilation because new CLI test omitted `execFileSync` import; added import and reran successfully.

## Evidence
- Cross-repository CLI/MCP sharing and isolation: `npm run build && npm_config_cache=/tmp/flucastr-b8-cache-ONQm5P/cache node --test dist/test/mem.test.js dist/test/mcp.test.js dist/test/agent-start.test.js dist/test/pi-context.test.js dist/test/project-scope.test.js` — pass; real HTTP/SQLite, 22/22 total.
- Claude SessionStart/Pi shared local identity and offline behavior: same command — pass; existing startup fallback checks passed.
- Invalid/missing/duplicate config and Git/config failure; explicit no-Git compatibility: same command — pass.
- Required build and existing/new tests: same command — pass, 22/22.

## Deviations
None.
