import { createFileRoute } from "@tanstack/react-router";

import { TraceMitraWorkspace } from "@/components/tracemitra/TraceMitraWorkspace";

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: "Analysis History · TraceMitra" },
      { name: "description", content: "Review and manage Python analyses saved privately in this browser with TraceMitra." },
      { property: "og:title", content: "Analysis History · TraceMitra" },
      { property: "og:description", content: "Reopen or remove past code analyses stored on your device." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HistoryRoute,
});

function HistoryRoute() {
  return <TraceMitraWorkspace activeView="history" />;
}