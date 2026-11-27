# TraceMitra

TraceMitra is a local-first Python debugging workspace for students and developers. It reports real syntax and runtime errors, explains common failures with explicit heuristics, steps through executed lines, shows variable snapshots, and maps functions and imports.

## Features

- Python 3 execution and AST parsing in a WebAssembly worker running in the browser.
- Syntax highlighting, runtime findings, captured output, line-by-line trace, and variable inspection.
- Function and import extraction from the Python syntax tree.
- Heuristic explanations for `ZeroDivisionError`, `NameError`, `TypeError`, `IndexError`, syntax errors, and indentation errors.
- Copy/download code actions and analysis history saved as a local SQLite database in browser storage.
- Responsive overview, debugger, tracer, dependency, and history screens.
- No paid APIs, secret keys, subscriptions, or server-side execution of submitted code.

## Important runtime note

This repository is a TanStack Start edge application, not a Python/Flask host. The deliverable therefore uses the supported app runtime, a restricted browser worker, and device-local SQLite. It does not include a Flask REST API, `app.py`, or a shared server database. See [the college project report](docs/PROJECT_REPORT.md) for the safe tracing subset and deployment notes.

## Local setup

Requirements: Bun plus a modern browser with WebAssembly and IndexedDB support.

```sh
bun install
bun run dev
```

Open the local URL printed by the dev server. Use the Overview's sample issue or open **Python debugger** to edit code. Run **Run analysis**, then use **Execution trace** and **Dependencies** to inspect the result. History is private to the current browser profile.

## Tests

```sh
bun run test
```

The tests cover route availability, the exact source-size boundary, and deterministic heuristic guidance. The live browser flow should also be checked after changes to the worker or storage layer.

## Source layout

```text
src/
  components/tracemitra/   Workspace UI, editor, and shared analysis state
  lib/                     Analysis contracts, browser-local SQLite, and limits
  routes/                  Overview, debugger, trace, dependencies, and history
  workers/                 Restricted Pyodide analyzer worker
  test/                    Vitest route and guidance tests
public/pyodide/            Local CPython WebAssembly runtime assets
docs/                      College project report and limitations
```

## Deployment

Deploy the TanStack Start output with a provider that supports its Vite/TanStack runtime, such as Cloudflare Workers/Pages, Vercel Hobby, or Netlify's free offering. Use the provider's current TanStack adapter guide and check its present free-tier limits. For static hosting, configure fallback routing for `/debugger`, `/tracer`, `/dependencies`, and `/history`. The application has no required API secrets; history stays in the visitor's browser and is not shared across devices.