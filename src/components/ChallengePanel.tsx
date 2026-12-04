import { useState } from "react";
import { ArrowRight, Check, Lightbulb, X } from "lucide-react";

import { PlaceValueHelp } from "@/components/PlaceValueHelp";
import { Button } from "@/components/ui/button";
import {
  checkAnswer,
  hintsFor,
  makeChallenge,
  questionText,
  type AnswerResult,
  type Challenge,
  type Level,
} from "@/lib/challenges";
import { cleanInput, type ValueState } from "@/lib/percent-strips";
import { shiftHelp } from "@/lib/place-value";
import { cn } from "@/lib/utils";

const LEVELS: { level: Level; name: string; about: string }[] = [
  { level: 1, name: "Find a benchmark", about: "Start from 100% and find one block." },
  { level: 2, name: "Join blocks", about: "Start from 100% and build a new percent." },
  {
    level: 3,
    name: "Start from a part",
    about: "Start from a smaller block or a stack of blocks.",
  },
  {
    level: 4,
    name: "Find the percent",
    about: "You know the part and the whole. Find the percent.",
  },
];

function feedback(c: Challenge, result: AnswerResult): string {
  switch (result) {
    case "correct":
      return c.kind === "percent"
        ? `Yes! ${c.targetValue} ${c.unit} is ${c.targetPct}% of the ${c.unit}.`
        : `Yes! ${c.targetPct}% of the ${c.unit} is ${c.answer} ${c.unit}.`;
    case "amount":
      return `That is a number of ${c.unit}. The question asks for a percent.`;
    case "empty":
      return "Type your answer in the box first.";
    case "blocks":
      return `Check your blocks. The challenge says ${c.givenPct}% is ${c.givenValue} ${c.unit}, but your blocks say something different.`;
    case "percent":
      return `${c.targetPct} is the percent. How many ${c.unit} is ${c.targetPct}%?`;
    case "given":
      return `${c.givenValue} is the number you were given for ${c.givenPct}%. What is ${c.targetPct}%?`;
    case "high":
      return "Not yet. That is too high. Try again, or ask for a hint.";
    case "low":
      return "Not yet. That is too low. Try again, or ask for a hint.";
  }
}

type Props = {
  challenge: Challenge | null;
  valueState: ValueState;
  onChallenge: (challenge: Challenge | null) => void;
};

export function ChallengePanel({ challenge, valueState, onChallenge }: Props) {
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [hintCount, setHintCount] = useState(0);
  const [solved, setSolved] = useState(0);
  const [shiftOpen, setShiftOpen] = useState(false);

  const begin = (level: Level | null) => {
    setAnswer("");
    setResult(null);
    setHintCount(0);
    onChallenge(level === null ? null : makeChallenge(level, Math.random, challenge));
  };

  const hints = challenge ? hintsFor(challenge) : [];
  const done = result === "correct";
  // A wrong answer for 10% or 1% offers the place value chart for dividing by 10 or 100.
  const shift =
    challenge?.kind === "amount"
      ? shiftHelp(challenge.targetPct, [
          { percent: challenge.givenPct, value: challenge.givenValue },
        ])
      : null;
  const wrong =
    result !== null && result !== "correct" && result !== "empty" && result !== "blocks";

  return (
    <section
      aria-labelledby="challenge-heading"
      className="mt-6 rounded-xl border-2 border-border bg-card p-4"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h2 id="challenge-heading" className="min-w-0 font-display text-xl font-semibold">
          Challenges
        </h2>
        <p className="text-sm font-semibold text-muted-foreground" data-testid="solved-count">
          Solved: {solved}
        </p>
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        {LEVELS.map(({ level, name, about }) => (
          <Button
            key={level}
            variant={challenge?.level === level ? "default" : "outline"}
            size="sm"
            title={about}
            aria-pressed={challenge?.level === level}
            onClick={() => begin(level)}
          >
            {level}. {name}
          </Button>
        ))}
        {challenge && (
          <Button variant="ghost" size="sm" onClick={() => begin(null)}>
            <X /> Stop
          </Button>
        )}
      </div>

      {!challenge ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Pick a level to get a question. Use the blocks below to work it out, then check your
          answer.
        </p>
      ) : (
        <>
          <p className="mt-4 font-display text-xl font-semibold" data-testid="challenge-question">
            {questionText(challenge)}
          </p>

          <form
            className="mt-3 flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (done) return;
              const next = checkAnswer(challenge, answer, valueState);
              if (next === "correct") setSolved((n) => n + 1);
              setResult(next);
              setShiftOpen(
                shift !== null && next !== "correct" && next !== "empty" && next !== "blocks",
              );
            }}
          >
            <label className="text-sm font-semibold">
              Your answer
              <span className="mt-1 flex items-center gap-2">
                <input
                  inputMode="decimal"
                  value={answer}
                  disabled={done}
                  onChange={(e) => {
                    setAnswer(cleanInput(e.target.value));
                    setResult(null);
                  }}
                  className="block h-10 w-28 rounded-md border border-input bg-background px-3 text-base font-normal focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-70"
                />
                <span className="font-normal text-muted-foreground">
                  {challenge.kind === "percent" ? "%" : challenge.unit}
                </span>
              </span>
            </label>
            {done ? (
              <Button type="button" className="h-10" onClick={() => begin(challenge.level)}>
                Next challenge <ArrowRight />
              </Button>
            ) : (
              <>
                <Button type="submit" className="h-10">
                  <Check /> Check
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10"
                  disabled={hintCount >= hints.length}
                  onClick={() => setHintCount((n) => n + 1)}
                >
                  <Lightbulb />
                  {hintCount === 0
                    ? "Hint"
                    : hintCount >= hints.length
                      ? "No more hints"
                      : "Another hint"}
                </Button>
              </>
            )}
          </form>

          <p
            role="status"
            data-testid="challenge-feedback"
            className={cn(
              "mt-2 text-sm font-semibold empty:hidden",
              done ? "text-primary" : "text-destructive",
            )}
          >
            {result ? feedback(challenge, result) : ""}
          </p>

          {shift && wrong && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                data-testid="open-place-value"
                onClick={() => setShiftOpen(true)}
              >
                Show me the digits moving
              </Button>
              <PlaceValueHelp
                help={shift}
                unit={challenge.unit}
                open={shiftOpen}
                onOpenChange={setShiftOpen}
              />
            </>
          )}

          {hintCount > 0 && (
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm" data-testid="challenge-hints">
              {hints.slice(0, hintCount).map((hint) => (
                <li key={hint}>{hint}</li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
