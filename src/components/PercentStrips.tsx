import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { CircleAlert, Eye, EyeOff, Plus, RotateCcw, Table2, Trash2, Undo2, X } from "lucide-react";

import mathLabLogo from "@/assets/mrs-kellys-math-lab.svg.asset.json";
import { ChallengePanel } from "@/components/ChallengePanel";
import { RatioTableConnection } from "@/components/RatioTableConnection";
import { PlaceValueChart, placeValueExplanation } from "@/components/PlaceValueHelp";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { questionText, type Challenge } from "@/lib/challenges";
import {
  BENCHMARKS,
  agrees,
  applyValue,
  cleanInput,
  conflictWith,
  fits,
  parseValue,
  splitPlan,
  stackFacts,
  stripPercent,
  stripValue,
  type Benchmark,
  type ValueState,
} from "@/lib/percent-strips";
import { shiftHelp, type ShiftHelp } from "@/lib/place-value";
import { cn } from "@/lib/utils";

const BLOCK_STYLE: Record<Benchmark, string> = {
  100: "bg-block-100 text-block-100-foreground",
  50: "bg-block-50 text-block-50-foreground",
  25: "bg-block-25 text-block-25-foreground",
  10: "bg-block-10 text-block-10-foreground",
  5: "bg-block-5 text-block-5-foreground",
  1: "bg-block-1 text-block-1-foreground",
};

const WALL_ROWS = [100, 50, 25, 10, 5] as const;

type Strip = { id: number; blocks: Benchmark[]; label: string };
/** Where a dragged block came from when it was picked up off a strip. */
type From = { stripId: number; index: number };
const LABEL_CLEARED = "The stack changed, so its label was cleared.";
const WONT_FIT = "That block won't fit. A strip stops at 100%.";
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
  const [valueError, setValueErrorText] = useState<string | null>(null);
  // A wrong 10% or 1% value also shows the place value chart for dividing by 10 or 100.
  const [shift, setShift] = useState<ShiftHelp | null>(null);
  // The block to open for typing again when the message is closed with "Try again".
  const [retry, setRetry] = useState<{ pct: Benchmark; key: string } | null>(null);
  const setValueError = (
    text: string | null,
    help: ShiftHelp | null = null,
    again: { pct: Benchmark; key: string } | null = null,
  ) => {
    setValueErrorText(text);
    setShift(help);
    setRetry(again);
  };
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [strips, setStrips] = useState<Strip[]>([{ id: 1, blocks: [], label: "" }]);
  const [showTotals, setShowTotals] = useState(true);
  const [showRatio, setShowRatio] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [notice, setNotice] = useState<{ stripId: number; text: string } | null>(null);
  const [labelDraft, setLabelDraft] = useState<{ stripId: number; text: string } | null>(null);
  const facts = stackFacts(strips);

  const nextId = useRef(2);
  const wallRef = useRef<HTMLDivElement>(null);
  const start = useRef<{
    x: number;
    y: number;
    pct: Benchmark;
    pointer: number;
    from: From | null;
  } | null>(null);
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

  // The first number typed is the standard. Any other block has to agree with it,
  // and with any stack that already has a label.
  const finishEditing = (save: boolean) => {
    if (!editing) return;
    setEditing(null);
    if (!save || editing.draft === (values[editing.pct] ?? "")) return;
    const next = applyValue(valueState, editing.pct, editing.draft, facts);
    if (next.rejected) {
      const typed = parseValue(editing.draft);
      const clash = typed === null ? null : conflictWith(valueState, facts, editing.pct, typed);
      setValueError(
        `${editing.draft} doesn't work on a ${editing.pct}% block.${clash ? ` You said ${clash.percent}% is ${clash.value} ${unit}.` : ""} Work out what ${editing.pct}% must be and try again.`,
        shiftHelp(editing.pct, [
          ...BENCHMARKS.flatMap((b) => {
            const value = parseValue(values[b]);
            return value === null ? [] : [{ percent: b, value }];
          }),
          ...facts,
        ]),
        { pct: editing.pct, key: editing.key },
      );
      return;
    }
    const nextValue = next.standard === null ? null : parseValue(next.values[next.standard]);
    const known =
      next.standard !== null && nextValue !== null
        ? { percent: next.standard, value: nextValue }
        : null;
    const mismatched = (s: Strip) => {
      const label = parseValue(s.label);
      return known !== null && label !== null && !agrees(known, stripPercent(s.blocks), label);
    };
    const dropped =
      strips.some(mismatched) || Object.keys(values).length > Object.keys(next.values).length;
    setValueError(
      dropped && next.standard !== null
        ? "You changed your starting number, so the blocks and labels that no longer match were cleared."
        : null,
    );
    setStrips((all) => all.map((s) => (mismatched(s) ? { ...s, label: "" } : s)));
    setValueState({ values: next.values, standard: next.standard });
  };

  // A label is the total for the whole stack, e.g. four 10% blocks are 28 bananas.
  const commitLabel = (strip: Strip, text: string) => {
    setLabelDraft(null);
    const clean = cleanInput(text).replace(/\.$/, "");
    if (clean === strip.label) return;
    const value = parseValue(clean);
    if (value !== null) {
      const percent = stripPercent(strip.blocks);
      const others = stackFacts(strips.filter((s) => s.id !== strip.id));
      const clash = conflictWith(valueState, others, percent, value);
      if (clash) {
        setValueError(
          `${clean} doesn't work for this ${percent}% stack. You said ${clash.percent}% is ${clash.value} ${unit}. Work out what ${percent}% must be and try again.`,
        );
        return;
      }
    }
    setValueError(null);
    setStrips((all) =>
      all.map((s) => (s.id === strip.id ? { ...s, label: value === null ? "" : clean } : s)),
    );
  };

  // A label only describes the blocks it was typed for, so changing the stack clears it.
  const updateStrip = (stripId: number, change: (blocks: Benchmark[]) => Benchmark[]) => {
    const strip = strips.find((s) => s.id === stripId);
    setNotice(strip?.label ? { stripId, text: LABEL_CLEARED } : null);
    setStrips((all) =>
      all.map((s) => (s.id === stripId ? { ...s, blocks: change(s.blocks), label: "" } : s)),
    );
  };

  const addBlock = (stripId: number, pct: Benchmark) => {
    const strip = strips.find((s) => s.id === stripId);
    if (!strip) return;
    if (!fits(strip.blocks, pct)) {
      setNotice({ stripId, text: WONT_FIT });
      return;
    }
    updateStrip(stripId, (blocks) => [...blocks, pct]);
  };

  // Takes a block off a strip, and puts it on another strip when it was dropped on one.
  const moveBlock = (from: From, to: number | null) => {
    if (to === from.stripId) return;
    const source = strips.find((s) => s.id === from.stripId);
    const target = strips.find((s) => s.id === to);
    const pct = source?.blocks[from.index];
    if (!source || pct === undefined) return;
    if (target && !fits(target.blocks, pct)) {
      setNotice({ stripId: target.id, text: WONT_FIT });
      return;
    }
    const relabelled = source.label ? source : target?.label ? target : null;
    setNotice(relabelled ? { stripId: relabelled.id, text: LABEL_CLEARED } : null);
    setStrips((all) =>
      all.map((s) => {
        if (s.id === source.id) {
          return { ...s, blocks: s.blocks.filter((_, i) => i !== from.index), label: "" };
        }
        if (s.id === target?.id) return { ...s, blocks: [...s.blocks, pct], label: "" };
        return s;
      }),
    );
  };

  const startOver = () => {
    setValueState({ values: {}, standard: null });
    setValueError(null);
    setStrips([{ id: nextId.current++, blocks: [], label: "" }]);
    setNotice(null);
    setEditing(null);
    setLabelDraft(null);
  };

  // A new challenge is a new problem, so the blocks and strips start empty.
  const changeChallenge = (next: Challenge | null) => {
    startOver();
    if (next) setUnit(next.unit);
    setChallenge(next);
  };

  // Dragging: a block follows the pointer and lands on whichever strip is under it.
  const dragProps = (pct: Benchmark, from: From | null = null) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      moved.current = false;
      start.current = { x: e.clientX, y: e.clientY, pct, pointer: e.pointerId, from };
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
        if (s.from) moveBlock(s.from, over);
        else if (over !== null) addBlock(over, s.pct);
      }
      setDrag(null);
    },
    onPointerCancel: () => {
      stopScroller();
      start.current = null;
      setDrag(null);
    },
  });

  // One block, on the wall or on a strip. Tap to type its value, drag to move it.
  const block = (
    pct: Benchmark,
    key: string,
    label: string,
    from: From | null = null,
    className?: string,
  ) => {
    const isEditing = editing?.key === key;
    const value = values[pct] ?? "";
    const tiny = from !== null && pct === 1;
    return (
      <div
        role="button"
        tabIndex={0}
        data-testid={`block-${key}`}
        aria-label={`${label}${value ? `, ${value} ${unit}` : ", no value yet"}. Tap to type, ${from ? "drag off the strip to take it away" : "drag to a strip"}.`}
        className={cn(
          "block-face @container relative flex h-16 w-full cursor-grab touch-none flex-col items-center justify-center gap-0.5 rounded-md select-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden",
          isEditing ? "z-10" : "overflow-hidden",
          BLOCK_STYLE[pct],
          className,
        )}
        {...dragProps(pct, from)}
        onClick={() => {
          if (!moved.current && !isEditing) startEditing(pct, key);
        }}
        onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            startEditing(pct, key);
          }
          if (from && (e.key === "Backspace" || e.key === "Delete")) moveBlock(from, null);
        }}
      >
        {!tiny && (
          <>
            <span className="text-[clamp(0.625rem,26cqw,0.8125rem)] leading-none font-bold opacity-80">
              {pct}%
            </span>
            <span
              className={cn(
                "font-display text-[clamp(0.9375rem,32cqw,1.5rem)] leading-tight font-semibold",
                !value && "opacity-50",
                isEditing && "invisible",
              )}
            >
              {value || "?"}
            </span>
          </>
        )}
        {isEditing && (
          <input
            autoFocus
            data-block-input
            inputMode="decimal"
            aria-label={`Value of each ${pct}% block`}
            value={editing.draft}
            onChange={(e) => setEditing({ pct, key, draft: cleanInput(e.target.value) })}
            onBlur={() => finishEditing(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter") finishEditing(true);
              if (e.key === "Escape") finishEditing(false);
            }}
            className="absolute bottom-1 left-1/2 h-8 w-[calc(100%-0.5rem)] max-w-24 min-w-12 -translate-x-1/2 rounded-sm bg-card text-center font-display text-base font-semibold text-card-foreground shadow-md ring-3 ring-ring outline-hidden"
          />
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-10">
      <a
        href="https://mrskellymath.com"
        aria-label="Mrs. Kelly's Math Lab — launcher"
        className="mb-5 block w-fit max-w-full rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <img
          src={mathLabLogo.url}
          alt="Mrs. Kelly's Math Lab"
          width={330}
          height={96}
          className="h-auto w-[220px] max-w-full sm:w-[247.5px]"
        />
      </a>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Percentages Lab
          </h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground sm:text-base">
            Type what you know on a block. Work out the other blocks. Then join blocks to build any
            percent.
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
          Tap a block to type its value. Every block of the same size shows it. The first number you
          type is your starting number, and every other block has to match it.
        </p>
        {standard !== null ? (
          <p className="mt-1 text-sm font-semibold" data-testid="starting-number">
            Starting number: {standard}% is {values[standard]} {unit}
          </p>
        ) : (
          facts[0] && (
            <p className="mt-1 text-sm font-semibold" data-testid="starting-number">
              Starting number: {facts[0].percent}% is {facts[0].value} {unit}
            </p>
          )
        )}

        <div ref={wallRef} className="mt-3">
          {WALL_ROWS.map((pct) => (
            <div key={pct} className="flex">
              {Array.from({ length: 100 / pct }, (_, i) => (
                <div key={i} style={{ width: `${pct}%` }} className="p-[1.5px]">
                  {block(pct, `${pct}-${i}`, `${pct}% block`)}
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

        <div className="mt-2 flex items-center gap-2">
          <div className="w-20 shrink-0 sm:hidden">{block(5, "5-zoom", "5% block, zoomed in")}</div>
          <div className="w-20 shrink-0">{block(1, "1-zoom", "1% block, zoomed in")}</div>
          <p className="ml-1 min-w-0 text-sm text-muted-foreground">
            Tiny blocks are zoomed in here. Type on one, and drag it (or its row above) to a strip.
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
              Drag blocks onto a strip to join them. If you know what a whole stack is worth, type
              it on the stack's label. Tap a block on a strip to type its value, and drag it off the
              strip to take it away.
            </p>
            {challenge && (
              <p className="mt-1 text-sm font-semibold" data-testid="challenge-reminder">
                Challenge: {questionText(challenge)}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={showRatio ? "default" : "outline"}
              size="sm"
              aria-pressed={showRatio}
              onClick={() => setShowRatio((s) => !s)}
            >
              <Table2 />
              {showRatio ? "Hide Ratio Table Connection" : "Show Ratio Table Connection"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setShowTotals((s) => !s)}>
              {showTotals ? <EyeOff /> : <Eye />}
              {showTotals ? "Hide totals" : "Show totals"}
            </Button>
          </div>
        </div>

        <div className="mt-3 space-y-4">
          {strips.map((strip, index) => {
            const percent = stripPercent(strip.blocks);
            const total = stripValue(strip.blocks, values);
            const labelValue = parseValue(strip.label);
            const plan = labelValue === null || total !== null ? null : splitPlan(strip.blocks);
            const help = !plan
              ? ""
              : plan.kind === "mixed"
                ? "This stack mixes block sizes, so it can't be split into equal groups. Build it again with blocks that are all the same size."
                : plan.count === 1
                  ? `This stack is just one ${plan.size}% block, so the label is that block's value. Tap the block and type it.`
                  : `Split ${strip.label} ${unit} into ${plan.count} equal groups, one for each ${plan.size}% block (${strip.label} ÷ ${plan.count}). Tap a ${plan.size}% block and type what one group is.`;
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
                        = <span className="text-foreground">{total ?? labelValue ?? "?"}</span>{" "}
                        {unit}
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
                  {strip.blocks.length > 0 && (
                    <div className="mb-0.5 px-[1.5px]">
                      <label className="flex flex-wrap items-center gap-x-1.5 gap-y-1 px-2.5 text-sm font-semibold">
                        This whole stack is
                        <input
                          inputMode="decimal"
                          placeholder="?"
                          data-testid={`strip-label-${index + 1}`}
                          value={labelDraft?.stripId === strip.id ? labelDraft.text : strip.label}
                          onChange={(e) =>
                            setLabelDraft({ stripId: strip.id, text: cleanInput(e.target.value) })
                          }
                          onBlur={(e) => commitLabel(strip, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") e.currentTarget.blur();
                          }}
                          className="h-9 w-20 rounded-md border border-input bg-background px-2 text-center font-display text-base font-semibold focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden"
                        />
                        <span className="font-normal text-muted-foreground">{unit}</span>
                      </label>
                      {/* A bracket exactly as wide as the stack, tying the label to its blocks. */}
                      <div
                        aria-hidden
                        style={{ width: `${percent}%` }}
                        className={cn(
                          "mt-1.5 h-2.5 rounded-t-md border-2 border-b-0",
                          labelValue === null ? "border-input" : "border-foreground",
                        )}
                      />
                    </div>
                  )}
                  <div className="strip-track relative flex h-16 rounded-md">
                    {strip.blocks.length === 0 && (
                      <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-muted-foreground">
                        Drag blocks here
                      </span>
                    )}
                    {strip.blocks.map((pct, i) => (
                      <div
                        key={i}
                        style={{ width: `${pct}%` }}
                        className={cn("h-full shrink-0", pct === 1 ? "pr-px" : "p-[1.5px]")}
                      >
                        {block(
                          pct,
                          `s${strip.id}-${i}`,
                          `${pct}% block on strip ${index + 1}`,
                          { stripId: strip.id, index: i },
                          cn("h-full", pct === 1 && "rounded-[1px]"),
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="mt-1 flex justify-between px-0.5 text-xs font-semibold text-muted-foreground">
                    <span>0%</span>
                    <span>50%</span>
                    <span>100%</span>
                  </div>
                </div>

                {help && (
                  <p
                    data-testid={`strip-help-${index + 1}`}
                    className="mx-3 mt-2 rounded-md bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground"
                  >
                    {help}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-1.5 px-3">
                  <span className="text-xs font-semibold text-muted-foreground">
                    Or tap to add:
                  </span>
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
                  {notice?.stripId === strip.id ? notice.text : ""}
                </p>
              </div>
            );
          })}
        </div>

        {strips.length < 4 && (
          <Button
            variant="outline"
            className="mt-4"
            onClick={() =>
              setStrips((all) => [...all, { id: nextId.current++, blocks: [], label: "" }])
            }
          >
            <Plus /> Add another strip
          </Button>
        )}

        <RatioTableConnection
          open={showRatio}
          values={values}
          standard={standard}
          strips={strips}
          unit={unit}
          showTotals={showTotals}
        />
      </section>

      <Dialog open={valueError !== null} onOpenChange={(open) => !open && setValueError(null)}>
        <DialogContent
          data-testid="value-message"
          // Focus the pop-up itself: the Enter that typed the number must not press a button.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            if (e.currentTarget instanceof HTMLElement) e.currentTarget.focus();
          }}
          // "Try again" opens the block for typing, so focus goes to its box, not back to the page.
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            document.querySelector<HTMLInputElement>("[data-block-input]")?.focus();
          }}
          className="max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-xl gap-4 overflow-y-auto rounded-xl border-4 border-destructive bg-card p-4 sm:p-6"
        >
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 pr-6 font-display text-2xl text-destructive">
              <CircleAlert className="size-7 shrink-0" />
              {retry ? "That number doesn't fit" : "Heads up"}
            </DialogTitle>
            <DialogDescription className="text-base font-semibold text-foreground">
              {valueError}
            </DialogDescription>
          </DialogHeader>
          {shift && (
            <div className="rounded-lg bg-accent p-3">
              <p className="mb-2 text-sm">
                <span className="font-display text-base font-semibold">Need help? </span>
                {placeValueExplanation(shift, unit)}
              </p>
              <PlaceValueChart help={shift} unit={unit} />
            </div>
          )}
          <Button
            className="h-11 justify-self-end px-6 text-base"
            onClick={() => {
              const again = retry;
              setValueError(null);
              if (again) setEditing({ ...again, draft: values[again.pct] ?? "" });
            }}
          >
            {retry ? "Try again" : "OK"}
          </Button>
        </DialogContent>
      </Dialog>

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
