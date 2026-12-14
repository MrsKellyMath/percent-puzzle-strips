import type { Benchmark } from "@/lib/percent-strips";

/** The color classes for each block size, shared by every screen that draws blocks. */
export const BLOCK_STYLE: Record<Benchmark, string> = {
  100: "bg-block-100 text-block-100-foreground",
  50: "bg-block-50 text-block-50-foreground",
  25: "bg-block-25 text-block-25-foreground",
  10: "bg-block-10 text-block-10-foreground",
  5: "bg-block-5 text-block-5-foreground",
  1: "bg-block-1 text-block-1-foreground",
};
