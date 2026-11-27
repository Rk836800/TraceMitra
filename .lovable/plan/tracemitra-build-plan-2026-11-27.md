# TraceMitra build plan

## Product experience
- Replace the starter screen with TraceMitra, a compact, responsive developer workspace inspired by the requested navy/blue SaaS direction.
- Provide working navigation for Dashboard, Debugger, Tracer, Dependencies, and History, with keyboard-friendly editor controls and clear empty/loading/error states.
- Keep all analysis claims grounded in actual parsing/execution; label rule-based explanations and suggestions as heuristic, not AI.

## Analysis and persistence
- Implement Python analysis and step tracing in an isolated browser worker, with a strict execution timeout and a documented supported-language subset; never execute submitted code on the app server.
- Include syntax/runtime findings, variable snapshots, function/import relationships, highlighted trace steps, common-error explanations, and applicable heuristic fixes.
- Persist analysis history locally in a real SQLite database (WebAssembly) stored in browser persistence, with view/delete actions and safe handling for unavailable storage.

## Delivery and verification
- Use the project's supported TanStack Start stack, since this project cannot host a Flask/Python process; make the boundary visible in setup/documentation rather than pretending Flask is present.
- Add focused tests for concrete analyzer behaviors, run the relevant tests, verify the main flow in the live preview at desktop and mobile sizes, inspect build/runtime logs, and commit the finished work.
