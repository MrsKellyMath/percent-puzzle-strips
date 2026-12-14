import { createFileRoute } from "@tanstack/react-router";

import { RatioTablePuzzles } from "@/components/RatioTablePuzzles";

const title = "Ratio Table Puzzles — Percentages Lab";
const description =
  "Unlimited self-checking puzzles: pick only the ratio table columns you need to build a percent, then find its value.";

export const Route = createFileRoute("/ratio-table-puzzles")({
  // ?level=2 opens the table-only level, so a class can be sent straight to it.
  validateSearch: (search: Record<string, unknown>): { level?: number } =>
    Number(search["level"]) === 2 ? { level: 2 } : {},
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
  component: RatioTablePuzzlesPage,
});

function RatioTablePuzzlesPage() {
  const { level } = Route.useSearch();
  return (
    <main className="min-h-screen bg-background">
      <RatioTablePuzzles level={level === 2 ? 2 : 1} />
    </main>
  );
}
