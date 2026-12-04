import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { chartPlaces, placeDigits, placeName, type ShiftHelp } from "@/lib/place-value";
import { cn } from "@/lib/utils";

type ChartProps = { help: ShiftHelp; unit: string };

function divisor(help: ShiftHelp) {
  return help.places === 2 ? "100" : "10";
}

export function placeValueExplanation(help: ShiftHelp, unit: string) {
  return `You know ${help.fromPct}% is ${help.fromValue} ${unit}. To get from ${help.fromPct}% to ${help.toPct}%, divide by ${divisor(help)}. ${
    help.places === 2
      ? "That is dividing by 10 two times. Each time, every digit slides one place to the right."
      : "When you divide by 10, every digit slides one place to the right."
  }`;
}

/** A place value chart where the digits slide one place right each time you divide by 10. */
export function PlaceValueChart({ help, unit }: ChartProps) {
  const [step, setStep] = useState(0);
  useEffect(() => setStep(0), [help]);

  const columns = chartPlaces(help.fromValue, help.places);
  const high = columns[0] ?? 0;
  const { digits, zeros } = placeDigits(help.fromValue, step);
  const done = step >= help.places;
  // Decimal places sit after a narrow gap that holds the decimal point.
  const left = (place: number) =>
    `calc(${high - place} * var(--col) + ${place < 0 ? "var(--point)" : "0rem"})`;

  return (
    <div className="grid gap-3" data-testid="place-value-chart">
      <div className="overflow-x-auto pb-1">
        <div className="mx-auto w-max [--col:3rem] [--point:0.875rem] sm:[--col:3.5rem] sm:[--point:1rem]">
          <div className="flex items-end">
            {columns.map((place) => (
              <div key={place} className="flex">
                {place === -1 && <div className="w-(--point)" />}
                <div className="flex h-9 w-(--col) items-end justify-center px-0.5 pb-1 text-center text-[0.5625rem] leading-tight font-bold text-muted-foreground sm:text-[0.625rem]">
                  {placeName(place)}
                </div>
              </div>
            ))}
          </div>
          <div className="relative h-16">
            <div className="flex h-full">
              {columns.map((place) => (
                <div key={place} className="flex">
                  {place === -1 && (
                    <div className="flex w-(--point) items-end justify-center pb-1 font-display text-4xl leading-none font-semibold">
                      .
                    </div>
                  )}
                  <div
                    className={cn(
                      "h-full w-(--col) border-2 border-r-0 border-border bg-muted",
                      (place === high || place === -1) && "rounded-l-md",
                      (place === 0 || place === columns.at(-1)) && "rounded-r-md border-r-2",
                    )}
                  />
                </div>
              ))}
            </div>
            {zeros.map((place) => (
              <div
                key={`zero-${place}`}
                data-testid="pv-zero"
                style={{ left: left(place) }}
                className="absolute top-2 ml-1 flex h-12 w-[calc(var(--col)-0.5rem)] animate-in items-center justify-center rounded-md border-2 border-dashed border-input font-display text-3xl font-semibold text-muted-foreground duration-700 fade-in"
              >
                0
              </div>
            ))}
            {digits.map((d) => (
              <div
                key={d.id}
                data-testid="pv-digit"
                data-place={placeName(d.place)}
                style={{ left: left(d.place) }}
                className="block-face absolute top-2 ml-1 flex h-12 w-[calc(var(--col)-0.5rem)] items-center justify-center rounded-md bg-primary font-display text-3xl font-semibold text-primary-foreground transition-[left] duration-700 ease-in-out motion-reduce:transition-none"
              >
                {d.digit}
              </div>
            ))}
          </div>
        </div>
      </div>

      <p role="status" className="text-sm font-semibold" data-testid="pv-status">
        {done
          ? `Read the new number from the chart. That is what ${help.toPct}% is. A dotted 0 fills an empty place.`
          : step === 0
            ? `This is ${help.fromValue}. Press the button and watch the digits.`
            : "Every digit moved one place to the right. Divide by 10 one more time."}
      </p>

      <div className="flex flex-wrap gap-2">
        <Button
          className="h-10"
          data-testid="pv-divide"
          disabled={done}
          onClick={() => setStep((s) => s + 1)}
        >
          Divide by 10
        </Button>
        <Button variant="outline" className="h-10" disabled={step === 0} onClick={() => setStep(0)}>
          <RotateCcw /> Start again
        </Button>
      </div>
    </div>
  );
}

type Props = ChartProps & { open: boolean; onOpenChange: (open: boolean) => void };

/** The chart in a pop-up of its own, for a wrong challenge answer. */
export function PlaceValueHelp({ help, unit, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-testid="place-value-help"
        // Focus the pop-up itself: the Enter that submitted a wrong answer must not press a button.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          if (e.currentTarget instanceof HTMLElement) e.currentTarget.focus();
        }}
        className="max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-xl gap-3 overflow-y-auto rounded-xl bg-card p-4 sm:p-6"
      >
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Dividing by {divisor(help)}</DialogTitle>
          <DialogDescription className="text-sm text-foreground">
            {placeValueExplanation(help, unit)}
          </DialogDescription>
        </DialogHeader>
        <PlaceValueChart key={String(open)} help={help} unit={unit} />
        <DialogClose asChild>
          <Button className="h-10 justify-self-end">Try my answer again</Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
