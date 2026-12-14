import { Link } from "@tanstack/react-router";

const TAB =
  "rounded-full border-2 border-transparent px-4 py-1.5 text-sm font-bold text-muted-foreground transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden";
const ACTIVE = { className: "border-primary bg-primary text-primary-foreground hover:bg-primary" };

/** The tabs across the top of every page. Each tab is its own address. */
export function LabNav() {
  return (
    <nav aria-label="Percentages Lab" className="border-b-2 border-border bg-card">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap gap-2 px-4 py-2">
        <Link to="/" activeOptions={{ exact: true }} activeProps={ACTIVE} className={TAB}>
          Percent Blocks
        </Link>
        <Link to="/ratio-table-puzzles" activeProps={ACTIVE} className={TAB}>
          Ratio Table Puzzles
        </Link>
      </div>
    </nav>
  );
}
