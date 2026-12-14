import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CircleAlert, Lightbulb, PartyPopper, Shuffle, Star, Trash2, X } from "lucide-react";

import { MathLabLogo } from "@/components/MathLabLogo";
import { PlaceValueChart, placeValueExplanation } from "@/components/PlaceValueHelp";
import { RatioTableGrid } from "@/components/RatioTableGrid";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BLOCK_STYLE } from "@/lib/block-style";
import { cleanInput } from "@/lib/percent-strips";
import { shiftHelp, type ShiftHelp } from "@/lib/place-value";
import {
  blankMessage,
  checkBlank,
  checkPuzzle,
  makePuzzle,
  promptText,
  puzzleHints,
  type PuzzleColumn,
  type PuzzleLevel,
  type RatioPuzzle,
} from "@/lib/ratio-puzzles";
import { cn } from "@/lib/utils";

const LEVELS: { level: PuzzleLevel; name: string; about: string }[] = [
  {
    level: 1,
    name: "Level 1: From Blocks to Ratio Table",
    about: "Select only what you need. Tap the blocks or the columns that build the target.",
  },
  {
    level: 2,
    name: "Level 2: Ratio Table Only",
    about: "Just like on paper. Fill in the missing values, then pick the columns you need.",
  },
];
const STARS_KEY = "percentages-lab:ratio-puzzle-stars";
const INPUT =
  "h-9 w-full rounded-md border-2 border-input bg-card px-1 text-center font-display text-base font-semibold focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden";

type Stars = Record<PuzzleLevel, number>;
type Message = { text: string; shift: ShiftHelp | null };

/** One bank block, drawn from its benchmark tiles so 40% looks like four 10% blocks. */
function Tiles({ column }: { column: PuzzleColumn }) {
  return (
    <span className="flex h-full w-full">
      {Array.from({ length: column.tiles }, (_, i) => (
        <span key={i} className="h-full min-w-0 flex-1 p-[1px]">
          <span className={cn("block-face block h-full rounded-sm", BLOCK_STYLE[column.tile])} />
        </span>
      ))}
    </span>
  );
}

export function RatioTablePuzzles({ level }: { level: PuzzleLevel }) {
  // Puzzles are random, so the first one is made in the browser, after the page has loaded.
  const [puzzle, setPuzzle] = useState<RatioPuzzle | null>(null);
  const [picks, setPicks] = useState<number[]>([]);
  const [answer, setAnswer] = useState("");
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [filled, setFilled] = useState<number[]>([]);
  const [message, setMessage] = useState<Message | null>(null);
  const [notice, setNotice] = useState("");
  const [hints, setHints] = useState(0);
  const [solved, setSolved] = useState<string | null>(null);
  const [stars, setStars] = useState<Stars>({ 1: 0, 2: 0 });

  const newPuzzle = () => {
    setPuzzle(makePuzzle(level));
    setPicks([]);
    setAnswer("");
    setDrafts({});
    setFilled([]);
    setMessage(null);
    setNotice("");
    setHints(0);
    setSolved(null);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(newPuzzle, [level]);
  // Stars are kept on this device only.
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem(STARS_KEY) ?? "{}");
      const read = (key: string) => {
        const n = saved && typeof saved === "object" ? (saved as Record<string, unknown>)[key] : 0;
        return typeof n === "number" && n > 0 ? Math.floor(n) : 0;
      };
      setStars({ 1: read("1"), 2: read("2") });
    } catch {
      // Nothing saved yet, or storage is switched off.
    }
  }, []);

  const info = LEVELS.find((l) => l.level === level);
  const noun = level === 1 ? "blocks" : "columns";
  const waiting = puzzle ? puzzle.blanks.filter((p) => !filled.includes(p)) : [];
  const count = (percent: number) => picks.filter((p) => p === percent).length;

  const pick = (percent: number) => {
    if (solved) return;
    if (waiting.length > 0) {
      setNotice("Fill in the missing values first. Then pick your columns.");
      return;
    }
    if (picks.reduce((a, b) => a + b, 0) + percent > 100) {
      setNotice("That would be more than 100%, which is more than the whole.");
      return;
    }
    setNotice("");
    setPicks((all) => [...all, percent]);
  };
  const unpick = (index: number) => {
    if (solved) return;
    setNotice("");
    setPicks((all) => all.filter((_, i) => i !== index));
  };

  const commitBlank = (percent: number) => {
    if (!puzzle) return;
    const text = (drafts[percent] ?? "").replace(/\.$/, "");
    if (text === "") return;
    if (checkBlank(puzzle, percent, text)) {
      setFilled((all) => [...all, percent]);
      setNotice("");
      return;
    }
    const known = puzzle.columns
      .filter((c) => !waiting.includes(c.percent))
      .map((c) => ({ percent: c.percent, value: c.value }));
    setDrafts((all) => ({ ...all, [percent]: "" }));
    setMessage({ text: blankMessage(puzzle, percent, text), shift: shiftHelp(percent, known) });
  };

  const check = () => {
    if (!puzzle) return;
    if (waiting.length > 0) {
      setMessage({ text: "Fill in the missing values in the table first.", shift: null });
      return;
    }
    const feedback = checkPuzzle(puzzle, picks, answer, noun);
    if (feedback.kind !== "correct") {
      setMessage({ text: feedback.message, shift: null });
      return;
    }
    setSolved(feedback.message);
    const next = { ...stars, [level]: stars[level] + 1 };
    setStars(next);
    try {
      window.localStorage.setItem(STARS_KEY, JSON.stringify(next));
    } catch {
      // Storage is switched off: the star still shows until the page is closed.
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-10">
      <MathLabLogo />
      <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
        Ratio Table Puzzles
      </h1>
      <p className="mt-1 max-w-xl text-sm text-muted-foreground sm:text-base">
        Build a percent from the columns of a ratio table. Pick only the columns you need, then find
        the value.
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        {LEVELS.map((l) => (
          <Link
            key={l.level}
            to="/ratio-table-puzzles"
            search={l.level === 2 ? { level: 2 } : {}}
            aria-current={l.level === level ? "page" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-sm font-bold focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden",
              l.level === level
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:bg-accent",
            )}
          >
            {l.name}
            <span
              className="flex items-center gap-0.5 font-sans text-xs"
              aria-label={`${stars[l.level]} solved on this device`}
            >
              <Star className="size-3.5 fill-current" />
              {stars[l.level]}
            </span>
          </Link>
        ))}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{info?.about}</p>

      {!puzzle ? (
        <p className="mt-6 text-sm text-muted-foreground">Making a puzzle…</p>
      ) : (
        <section
          aria-labelledby="puzzle-prompt"
          className="mt-4 rounded-xl border-2 border-border bg-card p-3 sm:p-5"
        >
          <h2
            id="puzzle-prompt"
            data-testid="puzzle-prompt"
            className="font-display text-2xl font-semibold"
          >
            {promptText(puzzle)}
          </h2>

          {level === 1 && (
            <div className="mt-4">
              <h3 className="text-sm font-bold">Blocks already built. Tap the ones you need.</h3>
              <ul className="mt-2 space-y-1.5">
                {puzzle.columns.map((c) => (
                  <li key={c.percent}>
                    <button
                      type="button"
                      data-testid={`bank-${c.percent}`}
                      aria-pressed={count(c.percent) > 0}
                      aria-label={`${c.percent}% block, value ${c.value}${count(c.percent) ? `, picked ${count(c.percent)}` : ""}. Tap to pick it.`}
                      onClick={() => pick(c.percent)}
                      className={cn(
                        "grid w-full grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2 rounded-lg border-2 border-transparent p-1 text-left focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden",
                        count(c.percent) > 0
                          ? "border-ratio-used bg-ratio-used/30"
                          : "hover:bg-accent",
                      )}
                    >
                      <span className="font-display text-base leading-tight font-semibold">
                        {c.percent}% = {c.value}
                        {count(c.percent) > 1 && (
                          <span className="ml-1 font-sans text-xs font-bold">
                            ×{count(c.percent)}
                          </span>
                        )}
                      </span>
                      <span className="strip-track block h-9 rounded-md">
                        <span
                          className="block h-full min-w-[4px]"
                          style={{ width: `${c.percent}%` }}
                        >
                          <Tiles column={c} />
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {level === 2 && (
            <ol className="mt-3 list-inside list-decimal space-y-0.5 text-sm font-semibold">
              <li className={cn(waiting.length === 0 && "text-muted-foreground line-through")}>
                Type the missing values in the table.
              </li>
              <li>Tap only the columns that add up to {puzzle.target}%.</li>
              <li>Type the value of {puzzle.target}% in the Combined Target box.</li>
            </ol>
          )}

          <div className="mt-4">
            <h3 className="text-sm font-bold">
              Your {noun} for {puzzle.target}%
            </h3>
            {level === 1 && (
              <div
                aria-hidden
                data-testid="build-strip"
                className="mt-1 grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2 px-1"
              >
                <span />
                <span className="strip-track flex h-9 rounded-md">
                  {picks.map((p, i) => {
                    const column = puzzle.columns.find((c) => c.percent === p);
                    return (
                      column && (
                        <span key={i} className="h-full min-w-[4px]" style={{ width: `${p}%` }}>
                          <Tiles column={column} />
                        </span>
                      )
                    );
                  })}
                </span>
              </div>
            )}
            <div className="mt-2 flex min-h-9 flex-wrap items-center gap-1.5" data-testid="picks">
              {picks.length === 0 && (
                <span className="text-sm text-muted-foreground">Nothing picked yet.</span>
              )}
              {picks.map((p, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={solved !== null}
                  aria-label={`Take away ${p}%`}
                  onClick={() => unpick(i)}
                  className="flex items-center gap-1 rounded-full border-2 border-ratio-used bg-ratio-used/30 py-1 pr-2 pl-3 text-sm font-bold focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden"
                >
                  {p}% <X className="size-3.5" />
                </button>
              ))}
              {picks.length > 0 && !solved && (
                <Button variant="ghost" size="sm" onClick={() => setPicks([])}>
                  <Trash2 /> Clear
                </Button>
              )}
            </div>
          </div>

          <div className="mt-3 overflow-x-auto pb-1" data-testid="puzzle-table">
            <RatioTableGrid
              unit=""
              columns={puzzle.columns.map((c) => ({
                id: c.percent,
                percent: c.percent,
                used: count(c.percent) > 0,
                count: count(c.percent),
                onSelect: () => pick(c.percent),
                value: waiting.includes(c.percent) ? (
                  <input
                    inputMode="decimal"
                    placeholder="?"
                    aria-label={`Value of ${c.percent}%`}
                    value={drafts[c.percent] ?? ""}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      setDrafts((all) => ({ ...all, [c.percent]: cleanInput(e.target.value) }))
                    }
                    onBlur={() => commitBlank(c.percent)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                    }}
                    className={INPUT}
                  />
                ) : (
                  String(c.value)
                ),
              }))}
              targets={[
                {
                  id: 1,
                  caption: "Combined Target",
                  percent: puzzle.target,
                  parts: picks.map((p) => `${p}%`).join(" + "),
                  value: (
                    <input
                      inputMode="decimal"
                      placeholder="?"
                      aria-label={`Value of ${puzzle.target}%`}
                      disabled={solved !== null}
                      value={answer}
                      onChange={(e) => setAnswer(cleanInput(e.target.value))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") check();
                      }}
                      className={INPUT}
                    />
                  ),
                },
              ]}
            />
          </div>
          <p role="status" className="min-h-5 text-sm font-semibold text-destructive">
            {notice}
          </p>

          {solved ? (
            <div
              data-testid="puzzle-solved"
              className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-ratio-used bg-ratio-used/30 p-3"
            >
              <p className="flex items-center gap-2 font-display text-lg font-semibold">
                <PartyPopper className="size-6 shrink-0" /> {solved}
              </p>
              <Button className="h-11 px-6 text-base" onClick={newPuzzle}>
                Next puzzle
              </Button>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              <Button className="h-11 px-6 text-base" onClick={check}>
                Check Answer
              </Button>
              <Button
                variant="outline"
                className="h-11"
                disabled={hints >= puzzleHints(puzzle).length}
                onClick={() => setHints((n) => n + 1)}
              >
                <Lightbulb /> {hints === 0 ? "Hint" : "Another hint"}
              </Button>
              <Button variant="ghost" className="h-11" onClick={newPuzzle}>
                <Shuffle /> New puzzle
              </Button>
            </div>
          )}

          {hints > 0 && !solved && (
            <ol
              data-testid="puzzle-hints"
              className="mt-3 list-inside list-decimal space-y-1 rounded-lg bg-accent p-3 text-sm font-semibold text-accent-foreground"
            >
              {puzzleHints(puzzle)
                .slice(0, hints)
                .map((hint) => (
                  <li key={hint}>{hint}</li>
                ))}
            </ol>
          )}
        </section>
      )}

      <Dialog open={message !== null} onOpenChange={(open) => !open && setMessage(null)}>
        <DialogContent
          data-testid="puzzle-message"
          // Focus the pop-up itself: the Enter that typed the number must not press a button.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            if (e.currentTarget instanceof HTMLElement) e.currentTarget.focus();
          }}
          className="max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-xl gap-4 overflow-y-auto rounded-xl border-4 border-destructive bg-card p-4 sm:p-6"
        >
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 pr-6 font-display text-2xl text-destructive">
              <CircleAlert className="size-7 shrink-0" />
              Not quite yet
            </DialogTitle>
            <DialogDescription className="text-base font-semibold text-foreground">
              {message?.text}
            </DialogDescription>
          </DialogHeader>
          {message?.shift && (
            <div className="rounded-lg bg-accent p-3">
              <p className="mb-2 text-sm">
                <span className="font-display text-base font-semibold">Need help? </span>
                {placeValueExplanation(message.shift, "")}
              </p>
              <PlaceValueChart help={message.shift} unit="" />
            </div>
          )}
          <Button
            className="h-11 justify-self-end px-6 text-base"
            onClick={() => setMessage(null)}
          >
            Try again
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
