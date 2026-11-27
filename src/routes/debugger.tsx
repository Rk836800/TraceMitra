import { createFileRoute } from "@tanstack/react-router";

import { TraceMitraWorkspace } from "@/components/tracemitra/TraceMitraWorkspace";

export const Route = createFileRoute("/debugger")({
  head: () => ({
    meta: [
      { title: "Python Debugger · TraceMitra" },
      { name: "description", content: "Run bounded Python analysis, inspect real runtime errors, and copy or download your code in TraceMitra." },
      { property: "og:title", content: "Python Debugger · TraceMitra" },
      { property: "og:description", content: "Analyze Python code with browser-local execution and heuristic error guidance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DebuggerRoute,
});

function DebuggerRoute() {
  return <TraceMitraWorkspace activeView="debugger" />;
}