import { createFileRoute } from "@tanstack/react-router";

import { TraceMitraWorkspace } from "@/components/tracemitra/TraceMitraWorkspace";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TraceMitra — Python Debugging Workspace" },
      { name: "description", content: "Understand Python errors, trace execution, and inspect dependencies in a private browser-based debugging workspace." },
      { property: "og:title", content: "TraceMitra — Python Debugging Workspace" },
      { property: "og:description", content: "A local-first Python code debugger with step tracing and clear, rule-based explanations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DashboardRoute,
});

function DashboardRoute() {
  return <TraceMitraWorkspace activeView="dashboard" />;
}