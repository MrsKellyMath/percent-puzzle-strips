import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

// Fixed widths, so anything drawn above the table can line up with its columns.
export const RATIO_HEAD = 116;
export const RATIO_COL = 84;
export const RATIO_TARGET = 132;

export type GridColumn = {
  /** Ends the test ids: ratio-col-<id> and ratio-value-<id>. */
  id: number;
  percent: number;
  value: ReactNode;
  /** Green: this column is one of the ones being joined. */
  used: boolean;
  /** Shown as "×2" when a column is picked more than once. */
  count?: number;
  /** Makes the column tappable. */
  onSelect?: () => void;
};

export type GridTarget = {
  id: number;
  caption: string;
  percent: number;
  /** The percents being joined, e.g. "40% + 1%". */
  parts: string;
  value: ReactNode;
};

type Props = { unit: string; columns: readonly GridColumn[]; targets: readonly GridTarget[] };

const USED = "border-ratio-used bg-ratio-used/30 ring-2 ring-ratio-used ring-inset";

/** The horizontal two-row ratio table: one column per ratio, percent over value. */
export function RatioTableGrid({ unit, columns, targets }: Props) {
  const width = RATIO_HEAD + columns.length * RATIO_COL + targets.length * RATIO_TARGET;
  return (
    <table className="table-fixed border-separate border-spacing-0 text-center" style={{ width }}>
      <colgroup>
        <col style={{ width: RATIO_HEAD }} />
        {columns.map((c) => (
          <col key={c.id} style={{ width: RATIO_COL }} />
        ))}
        {targets.map((t) => (
          <col key={t.id} style={{ width: RATIO_TARGET }} />
        ))}
      </colgroup>
      <tbody>
        <tr>
          <th
            scope="row"
            className="rounded-tl-md border border-border bg-muted px-2 py-2 text-left text-sm font-bold"
          >
            Percent (%)
          </th>
          {columns.map((c) => (
            <td
              key={c.id}
              data-testid={`ratio-col-${c.id}`}
              data-used={c.used}
              onClick={c.onSelect}
              className={cn(
                "border border-l-0 border-border px-1 py-2 font-display text-lg font-semibold",
                c.used && USED,
                c.onSelect && "cursor-pointer",
              )}
            >
              {c.onSelect ? (
                <button
                  type="button"
                  aria-pressed={c.used}
                  aria-label={`${c.percent}% column${c.count ? `, picked ${c.count} ${c.count === 1 ? "time" : "times"}` : ""}. Tap to pick it.`}
                  className="w-full rounded-sm focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden"
                >
                  {c.percent}%
                  {(c.count ?? 0) > 1 && (
                    <span className="ml-1 font-sans text-xs font-bold">×{c.count}</span>
                  )}
                </button>
              ) : (
                `${c.percent}%`
              )}
            </td>
          ))}
          {targets.map((t) => (
            <td
              key={t.id}
              data-testid={`ratio-target-${t.id}`}
              className="border-y-2 border-r-2 border-l-4 border-primary bg-accent px-1 py-1 font-display text-lg leading-tight font-semibold"
            >
              <span className="block font-sans text-[11px] leading-tight font-bold tracking-wide text-muted-foreground uppercase">
                {t.caption}
              </span>
              {t.percent}%
              <span className="block font-sans text-[11px] leading-tight font-semibold text-muted-foreground">
                {t.parts}
              </span>
            </td>
          ))}
        </tr>
        <tr>
          <th
            scope="row"
            className="rounded-bl-md border border-t-0 border-border bg-muted px-2 py-2 text-left text-sm font-bold break-words"
          >
            Value{unit ? ` (${unit})` : ""}
          </th>
          {columns.map((c) => (
            <td
              key={c.id}
              data-testid={`ratio-value-${c.id}`}
              onClick={c.onSelect}
              className={cn(
                "border border-t-0 border-l-0 border-border px-1 py-2 font-display text-lg font-semibold",
                c.used && USED,
                c.onSelect && "cursor-pointer",
              )}
            >
              {c.value}
            </td>
          ))}
          {targets.map((t) => (
            <td
              key={t.id}
              data-testid={`ratio-target-value-${t.id}`}
              className="border-r-2 border-b-2 border-l-4 border-primary bg-accent px-1 py-2 font-display text-lg font-semibold"
            >
              {t.value}
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}
