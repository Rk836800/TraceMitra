import { createFileRoute } from "@tanstack/react-router";

import { TraceMitraWorkspace } from "@/components/tracemitra/TraceMitraWorkspace";

export const Route = createFileRoute("/dependencies")({
  head: () => ({
    meta: [
      { title: "Function Dependencies · TraceMitra" },
      { name: "description", content: "Explore Python function definitions, direct calls, and imported module references with TraceMitra." },
      { property: "og:title", content: "Function Dependencies · TraceMitra" },
      { property: "og:description", content: "Inspect function relationships and imports extracted from Python syntax." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DependenciesRoute,
});

function DependenciesRoute() {
  return <TraceMitraWorkspace activeView="dependencies" />;
}