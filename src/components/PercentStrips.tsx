import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Eye, EyeOff, Plus, RotateCcw, Trash2, Undo2, X } from "lucide-react";

import { ChallengePanel } from "@/components/ChallengePanel";
import { Button } from "@/components/ui/button";
import { questionText, type Challenge } from "@/lib/challenges";
import {
  BENCHMARKS,
  applyValue,
  cleanInput,
  fits,
  stripPercent,
  stripValue,
  type Benchmark,
  type ValueState,
} from "@/lib/percent-strips";
import { cn } from "@/lib/utils";

const BLOCK_STYLE: Record<Benchmark, string> = {
  100: "bg-block-100 text-block-100-foreground",
  50: "bg-block-50 text-block-50-foreground",
  25: "bg-block-25 text-block-25-foreground",
  10: "bg-block-10 text-block-10-foreground",
  1: "bg-block-1 text-block-1-foreground",
};

const WALL_ROWS = [100, 50, 25, 10] as const;

type Strip = { id: number; blocks: Benchmark[] };
type Drag = { pct: Benchmark; x: number; y: number; width: number; over: number | null };
type Editing = { pct: Benchmark; key: string; draft: string };

function stripAt(x: number, y: number): number | null {
  const el = document.elementFromPoint(x, y)?.closest("[data-strip-id]");
  const id = el?.getAttribute("data-strip-id");
  return id ? Number(id) : null;
}

export function PercentStrips() {
  const [unit, setUnit] = useState("cookies");
  const [valueState, setValueState] = useState<ValueState>({ values: {}, standard: null });
  const { values, standard } = valueState;
  const [valueError, setValueError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [strips, setStrips] = useState<Strip[]>([{ id: 1, blocks: [] }]);
  const [showTotals, setShowTotals] = useState(true);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [notice, setNotice] = useState<number | null>(null);

  const nextId = useRef(2);
  const wallRef = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; pct: Benchmark; pointer: number } | null>(null);
  const moved = useRef(false);
  // While a block is dragged near the top or bottom edge, the page scrolls so a strip
  // below the screen can still be reached (phones).
  const pointerY = useRef(0);
  const scroller = useRef<number | null>(null);
  const stopScroller = () => {
    if (scroller.current !== null) window.clearInterval(scroller.current);
    scroller.current = null;
  };
  const startScroller = () => {
    stopScroller();
    scroller.current = window.setInterval(() => {
      const edge = 72;
      if (pointerY.current > window.innerHeight - edge) window.scrollBy(0, 12);
      else if (pointerY.current < edge) window.scrollBy(0, -12);
    }, 16);
  };

  const startEditing = (pct: Benchmark, key: string) => {
    setValueError(null);
    setEditing({ pct, key, draft: values[pct] ?? "" });
  };

  // The first number typed is the standard. Any other block has to agree with it.
  const finishEditing = (save: boolean) => {
    if (!editing) return;
    setEditing(null);
    if (!save || editing.draft === (values[editing.pct] ?? "")) return;
    const next = applyValue(valueState, editing.pct, editing.draft);
    if (next.rejected && standard !== null) {
      setValueError(
        `${editing.draft} doesn't work on a ${editing.pct}% block. You said ${standard}% is ${values[standard] ?? ""} ${unit}. Work out what ${editing.pct}% must be and try again.`,
      );
      return;
    }
    const dropped = Object.keys(values).length > Object.keys(next.values).length;
    setValueError(
      dropped && next.standard !== null
        ? "You changed your starting number, so the blocks that no longer match were cleared."
        : null,
    );
    setValueState({ values: next.values, standard: next.standard });
  };

  const addBlock = (stripId: number, pct: Benchmark) => {
    const strip = strips.find((s) => s.id === stripId);
    if (!strip) return;
    if (!fits(strip.blocks, pct)) {
      setNotice(stripId);
      return;
    }
    setNotice(null);
    setStrips((all) =>
      all.map((s) => (s.id === stripId ? { ...s, blocks: [...s.blocks, pct] } : s)),
    );
  };

  const updateStrip = (stripId: number, change: (blocks: Benchmark[]) => Benchmark[]) => {
    setNotice(null);
    setStrips((all) => all.map((s) => (s.id === stripId ? { ...s, blocks: change(s.blocks) } : s)));
  };

  const startOver = () => {
    setValueState({ values: {}, standard: null });
    setValueError(null);
    setStrips([{ id: nextId.current++, blocks: [] }]);
    setNotice(null);
    setEditing(null);
  };

  // A new challenge is a new problem, so the blocks and strips start empty.
  const changeChallenge = (next: Challenge | null) => {
    startOver();
    if (next) setUnit(next.unit);
    setChallenge(next);
  };

  // Dragging: a block follows the pointer and lands on whichever strip is under it.
  const dragProps = (pct: Benchmark) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      moved.current = false;
      start.current = { x: e.clientX, y: e.clientY, pct, pointer: e.pointerId };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const s = start.current;
      if (!s || s.pointer !== e.pointerId) return;
      if (!moved.current) {
        if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < 6) return;
        moved.current = true;
        setEditing(null);
        startScroller();
      }
      pointerY.current = e.clientY;
      const wall = wallRef.current?.getBoundingClientRect().width ?? 320;
      setDrag({
        pct: s.pct,
        x: e.clientX,
        y: e.clientY,
        width: Math.max((wall * s.pct) / 100, 12),
        over: stripAt(e.clientX, e.clientY),
      });
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const s = start.current;
      start.current = null;
      stopScroller();
      if (s && moved.current) {
        const over = stripAt(e.clientX, e.clientY);
        if (over !== null) addBlock(over, s.pct);
      }
      setDrag(null);
    },
    onPointerCancel: () => {
      stopScroller();
      start.current = null;
      setDrag(null);
    },
  });

  const wallBlock = (pct: Benchmark, key: string, label: string, className?: string) => {
    const isEditing = editing?.key === key;
    const value = values[pct] ?? "";
    return (
      <div
        role="button"
        tabIndex={0}
        data-testid={`block-${key}`}
        aria-label={`${label}${value ? `, ${value} ${unit}` : ", no value yet"}. Tap to type, drag to a strip.`}
        className={cn(
          "block-face @container flex h-16 w-full cursor-grab touch-none flex-col items-center justify-center gap-0.5 overflow-hidden rounded-md select-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden",
          BLOCK_STYLE[pct],
          className,
        )}
        {...dragProps(pct)}
        onClick={() => {
          if (!moved.current && !isEditing) startEditing(pct, key);
        }}
        onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            startEditing(pct, key);
          }
        }}
      >
        <span className="text-[clamp(0.625rem,26cqw,0.8125rem)] leading-none font-bold opacity-80">
          {pct}%
        </span>
        {isEditing ? (
          <input
            autoFocus
            inputMode="decimal"
            aria-label={`Value of each ${pct}% block`}
            value={editing.draft}
            onChange={(e) => setEditing({ pct, key, draft: cleanInput(e.target.value) })}
            onBlur={() => finishEditing(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter") finishEditing(true);
              if (e.key === "Escape") finishEditing(false);
            }}
            className="w-full max-w-24 border-b-2 border-current bg-transparent text-center font-display text-base leading-tight font-semibold outline-hidden"
          />
        ) : (
          <span
            className={cn(
              "font-display text-[clamp(0.9375rem,32cqw,1.5rem)] leading-tight font-semibold",
              !value && "opacity-50",
            )}
          >
            {value || "?"}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Percent Strips
          </h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground sm:text-base">
            Type what you know on a block. Work out the other blocks. Then join blocks to build
            any percent.
          </p>
        </div>
        <div className="flex items-end gap-2">
          <label className="text-sm font-semibold">
            What are we counting?
            <input
              value={unit}
              onChange={(e) => setUnit(e.target.value.slice(0, 20))}
              className="mt-1 block h-10 w-40 rounded-md border border-input bg-card px-3 text-base font-normal focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden"
            />
          </label>
          <Button variant="outline" className="h-10" onClick={startOver}>
            <RotateCcw /> Start over
          </Button>
        </div>
      </header>

      <ChallengePanel challenge={challenge} valueState={valueState} onChallenge={changeChallenge} />

      <section aria-labelledby="blocks-heading" className="mt-8">
        <h2 id="blocks-heading" className="font-display text-xl font-semibold">
          Benchmark blocks
        </h2>
        <p className="text-sm text-muted-foreground">
          Tap a block to type its value. Every block of the same size shows it. The first number
          you type is your starting number, and every other block has to match it.
        </p>
        {standard !== null && (
          <p className="mt-1 text-sm font-semibold" data-testid="starting-number">
            Starting number: {standard}% is {values[standard]} {unit}
          </p>
        )}

        <div ref={wallRef} className="mt-3">
          {WALL_ROWS.map((pct) => (
            <div key={pct} className="flex">
              {Array.from({ length: 100 / pct }, (_, i) => (
                <div key={i} style={{ width: `${pct}%` }} className="p-[1.5px]">
                  {wallBlock(pct, `${pct}-${i}`, `${pct}% block`)}
                </div>
              ))}
            </div>
          ))}
          <div className="p-[1.5px]">
            <div
              data-testid="row-1"
              aria-hidden
              className="one-percent-row h-10 cursor-grab touch-none rounded-sm"
              {...dragProps(1)}
            />
          </div>
        </div>

        <div className="mt-2 flex items-center gap-3">
          <div className="w-20 shrink-0">{wallBlock(1, "1-zoom", "1% block, zoomed in")}</div>
          <p className="min-w-0 text-sm text-muted-foreground">
            A 1% block is tiny, so here is one zoomed in. Type its value here, and drag it (or the
            row above) to a strip.
          </p>
        </div>
      </section>

      <section aria-labelledby="build-heading" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="min-w-0">
            <h2 id="build-heading" className="font-display text-xl font-semibold">
              Build a percent
            </h2>
            <p className="text-sm text-muted-foreground">
              Drag blocks onto a strip to join them. Tap a block on a strip to take it off.
            </p>
            {challenge && (
              <p className="mt-1 text-sm font-semibold" data-testid="challenge-reminder">
                Challenge: {questionText(challenge)}
              </p>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowTotals((s) => !s)}>
            {showTotals ? <EyeOff /> : <Eye />}
            {showTotals ? "Hide totals" : "Show totals"}
          </Button>
        </div>

        <div className="mt-3 space-y-4">
          {strips.map((strip, index) => {
            const percent = stripPercent(strip.blocks);
            const total = stripValue(strip.blocks, values);
            const isOver = drag?.over === strip.id;
            return (
              <div
                key={strip.id}
                data-strip-id={strip.id}
                data-testid={`strip-${index + 1}`}
                className={cn(
                  "rounded-xl border-2 border-dashed border-border bg-card py-3 transition-colors",
                  isOver && "border-primary bg-accent",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-3">
                  <p
                    className="font-display text-2xl font-semibold"
                    data-testid={`strip-total-${index + 1}`}
                  >
                    {percent}%
                    {showTotals && strip.blocks.length > 0 && (
                      <span className="text-muted-foreground">
                        {" "}
                        = <span className="text-foreground">{total ?? "?"}</span> {unit}
                      </span>
                    )}
                  </p>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={strip.blocks.length === 0}
                      onClick={() => updateStrip(strip.id, (b) => b.slice(0, -1))}
                    >
                      <Undo2 /> Undo
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={strip.blocks.length === 0}
                      onClick={() => updateStrip(strip.id, () => [])}
                    >
                      <Trash2 /> Clear
                    </Button>
                    {strips.length > 1 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Remove strip ${index + 1}`}
                        onClick={() => setStrips((all) => all.filter((s) => s.id !== strip.id))}
                      >
                        <X />
                      </Button>
                    )}
                  </div>
                </div>

                {/* Same width as the block wall above, so sizes line up exactly. */}
                <div className="-mx-0.5 mt-2">
                  <div className="strip-track relative flex h-16 rounded-md">
                    {strip.blocks.length === 0 && (
                      <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-muted-foreground">
                        Drag blocks here
                      </span>
                    )}
                    {strip.blocks.map((pct, i) => (
                      <button
                        key={i}
                        type="button"
                        style={{ width: `${pct}%` }}
                        aria-label={`Take off ${pct}% block`}
                        onClick={() => updateStrip(strip.id, (b) => b.filter((_, j) => j !== i))}
                        className={cn("h-full shrink-0", pct === 1 ? "pr-px" : "p-[1.5px]")}
                      >
                        <span
                          className={cn(
                            "block-face @container flex h-full w-full flex-col items-center justify-center gap-0.5 overflow-hidden",
                            pct === 1 ? "rounded-[1px]" : "rounded-md",
                            BLOCK_STYLE[pct],
                          )}
                        >
                          {pct !== 1 && (
                            <>
                              <span className="text-[clamp(0.625rem,26cqw,0.8125rem)] leading-none font-bold opacity-80">
                                {pct}%
                              </span>
                              <span
                                className={cn(
                                  "font-display text-[clamp(0.9375rem,32cqw,1.5rem)] leading-tight font-semibold",
                                  !values[pct] && "opacity-50",
                                )}
                              >
                                {values[pct] || "?"}
                              </span>
                            </>
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="mt-1 flex justify-between px-0.5 text-xs font-semibold text-muted-foreground">
                    <span>0%</span>
                    <span>50%</span>
                    <span>100%</span>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5 px-3">
                  <span className="text-xs font-semibold text-muted-foreground">Or tap to add:</span>
                  {BENCHMARKS.filter((b) => b !== 100).map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => addBlock(strip.id, pct)}
                      className={cn(
                        "block-face rounded-md px-2.5 py-1 text-sm font-bold focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden",
                        BLOCK_STYLE[pct],
                      )}
                    >
                      +{pct}%
                    </button>
                  ))}
                </div>
                <p role="status" className="px-3 text-sm font-semibold text-destructive">
                  {notice === strip.id ? "That block won't fit. A strip stops at 100%." : ""}
                </p>
              </div>
            );
          })}
        </div>

        {strips.length < 4 && (
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => setStrips((all) => [...all, { id: nextId.current++, blocks: [] }])}
          >
            <Plus /> Add another strip
          </Button>
        )}
      </section>

      {valueError && (
        <div
          role="alert"
          className="fixed inset-x-3 bottom-3 z-40 mx-auto grid max-w-xl grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-lg bg-destructive px-4 py-3 text-sm font-semibold text-destructive-foreground shadow-xl"
        >
          <p className="min-w-0">{valueError}</p>
          <button
            type="button"
            aria-label="Close message"
            onClick={() => setValueError(null)}
            className="shrink-0 rounded-sm focus-visible:ring-3 focus-visible:ring-current focus-visible:outline-hidden"
          >
            <X className="size-5" />
          </button>
        </div>
      )}

      {drag && (
        <div
          aria-hidden
          style={{ left: drag.x - drag.width / 2, top: drag.y - 32, width: drag.width }}
          className={cn(
            "block-face pointer-events-none fixed z-50 flex h-16 -rotate-2 flex-col items-center justify-center overflow-hidden rounded-md opacity-90 shadow-xl",
            BLOCK_STYLE[drag.pct],
          )}
        >
          {drag.width >= 30 && (
            <>
              <span className="text-xs leading-none font-bold opacity-80">{drag.pct}%</span>
              <span className="font-display text-base leading-tight font-semibold">
                {values[drag.pct] || "?"}
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
