import { createFileRoute } from "@tanstack/react-router";

import { TraceMitraWorkspace } from "@/components/tracemitra/TraceMitraWorkspace";

export const Route = createFileRoute("/tracer")({
  head: () => ({
    meta: [
      { title: "Execution Trace · TraceMitra" },
      { name: "description", content: "Step through executed Python lines and inspect variable snapshots in TraceMitra." },
      { property: "og:title", content: "Execution Trace · TraceMitra" },
      { property: "og:description", content: "Review line-by-line Python execution and variable values in a bounded browser sandbox." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TracerRoute,
});

function TracerRoute() {
  return <TraceMitraWorkspace activeView="tracer" />;
}