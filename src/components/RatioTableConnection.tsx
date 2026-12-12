import { useId, useState } from "react";

import { buildRatioTable, orderColumns, type RatioStrip } from "@/lib/ratio-table";
import type { Benchmark, BlockValues } from "@/lib/percent-strips";
import { cn } from "@/lib/utils";

// Fixed widths so the arrows can be drawn exactly above their columns.
const HEAD = 116;
const COL = 84;
const TARGET = 132;
const ARROWS_HEIGHT = 66;

type Props = {
  open: boolean;
  values: BlockValues;
  standard: Benchmark | null;
  strips: readonly RatioStrip[];
  unit: string;
  showTotals: boolean;
};

/**
 * The blocks and strips again as a ratio table: one column per ratio, percent over value.
 * Always mounted so it can remember the order columns appeared in; draws only when open.
 */
export function RatioTableConnection({ open, values, standard, strips, unit, showTotals }: Props) {
  const markerId = useId();
  const [order, setOrder] = useState<number[]>([]);
  const present = buildRatioTable(values, standard, strips, order).columns.map((c) => c.percent);
  const nextOrder = orderColumns(order, present);
  if (nextOrder.length !== order.length || nextOrder.some((p, i) => p !== order[i])) {
    setOrder(nextOrder);
  }
  if (!open) return null;

  const { columns, targets } = buildRatioTable(values, standard, strips, nextOrder);
  const shown = (value: number | null, computed: boolean) =>
    value === null || (computed && !showTotals) ? "?" : String(value);
  const center = (index: number) => HEAD + index * COL + COL / 2;
  const arrows = columns.flatMap((column, to) => {
    const from = columns.findIndex((c) => c.percent === column.from?.percent);
    if (!column.from || from < 0) return [];
    const dir = to > from ? 1 : -1;
    const x1 = center(from) + dir * 9;
    const x2 = center(to) - dir * 9;
    const rise = Math.min(14 + 12 * Math.abs(to - from), 48);
    const base = ARROWS_HEIGHT - 4;
    return [
      {
        key: column.percent,
        d: `M ${x1} ${base} Q ${(x1 + x2) / 2} ${base - 2 * rise} ${x2} ${base}`,
        x: (x1 + x2) / 2,
        y: base - rise - 4,
        op: column.from.op,
        text: `${column.percent}% was built from ${column.from.percent}%${column.from.op ? ` (${column.from.op})` : ""}.`,
      },
    ];
  });
  const width = HEAD + columns.length * COL + targets.length * TARGET;

  return (
    <section
      aria-labelledby="ratio-heading"
      data-testid="ratio-table"
      className="mt-6 rounded-xl border-2 border-border bg-card p-3 sm:p-4"
    >
      <h3 id="ratio-heading" className="font-display text-lg font-semibold">
        Ratio table connection
      </h3>
      <p className="text-sm text-muted-foreground">
        Each column is one ratio: a percent with its value underneath. An arrow shows which column a
        new column was built from. Green columns are the ones joined on a strip.
      </p>

      {columns.length === 0 ? (
        <p className="mt-3 rounded-md bg-muted px-3 py-2 text-sm font-semibold">
          Type a value on a block, or build a strip, to start the table.
        </p>
      ) : (
        <div className="mt-2 overflow-x-auto pb-1">
          <div style={{ width }}>
            <svg
              aria-hidden
              width={width}
              height={ARROWS_HEIGHT}
              className="block text-muted-foreground"
            >
              <defs>
                <marker
                  id={markerId}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
                </marker>
              </defs>
              {arrows.map((a) => (
                <g key={a.key} data-testid={`ratio-arrow-${a.key}`}>
                  <path
                    d={a.d}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    opacity="0.7"
                    markerEnd={`url(#${markerId})`}
                  />
                  {a.op && (
                    <text
                      x={a.x}
                      y={a.y}
                      textAnchor="middle"
                      fill="currentColor"
                      className="text-[11px] font-bold"
                    >
                      {a.op}
                    </text>
                  )}
                </g>
              ))}
            </svg>
            <ul className="sr-only">
              {arrows.map((a) => (
                <li key={a.key}>{a.text}</li>
              ))}
            </ul>

            <table
              className="table-fixed border-separate border-spacing-0 text-center"
              style={{ width }}
            >
              <colgroup>
                <col style={{ width: HEAD }} />
                {columns.map((c) => (
                  <col key={c.percent} style={{ width: COL }} />
                ))}
                {targets.map((t) => (
                  <col key={t.strip} style={{ width: TARGET }} />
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
                      key={c.percent}
                      data-testid={`ratio-col-${c.percent}`}
                      data-used={c.used}
                      className={cn(
                        "border border-l-0 border-border px-1 py-2 font-display text-lg font-semibold",
                        c.used &&
                          "border-ratio-used bg-ratio-used/30 ring-2 ring-ratio-used ring-inset",
                      )}
                    >
                      {c.percent}%
                    </td>
                  ))}
                  {targets.map((t) => (
                    <td
                      key={t.strip}
                      data-testid={`ratio-target-${t.strip}`}
                      className="border-y-2 border-r-2 border-l-4 border-primary bg-accent px-1 py-1 font-display text-lg leading-tight font-semibold"
                    >
                      <span className="block font-sans text-[11px] leading-tight font-bold tracking-wide text-muted-foreground uppercase">
                        Combined Target{strips.length > 1 ? ` (strip ${t.strip})` : ""}
                      </span>
                      {t.percent}%
                      <span className="block font-sans text-[11px] leading-tight font-semibold text-muted-foreground">
                        {t.parts.map((p) => `${p}%`).join(" + ")}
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
                      key={c.percent}
                      data-testid={`ratio-value-${c.percent}`}
                      className={cn(
                        "border border-t-0 border-l-0 border-border px-1 py-2 font-display text-lg font-semibold",
                        c.used &&
                          "border-ratio-used bg-ratio-used/30 ring-2 ring-ratio-used ring-inset",
                      )}
                    >
                      {shown(c.value, c.computed)}
                    </td>
                  ))}
                  {targets.map((t) => (
                    <td
                      key={t.strip}
                      data-testid={`ratio-target-value-${t.strip}`}
                      className="border-r-2 border-b-2 border-l-4 border-primary bg-accent px-1 py-2 font-display text-lg font-semibold"
                    >
                      {shown(t.value, t.computed)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
