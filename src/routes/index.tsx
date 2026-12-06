import { createFileRoute } from "@tanstack/react-router";

import { PercentStrips } from "@/components/PercentStrips";

const title = "Percentages Lab — a percentage number sense manipulative";
const description =
  "Colorful, proportional 50%, 25%, 10% and 1% blocks. Type what you know, work out the rest, and join blocks to build any percent.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="min-h-screen bg-background">
      <PercentStrips />
    </main>
  );
}
