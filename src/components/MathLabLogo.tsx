import mathLabLogo from "@/assets/mrs-kellys-math-lab.svg.asset.json";

/** The Mrs. Kelly's Math Lab logo at the top of every page; it opens the launcher. */
export function MathLabLogo() {
  return (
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
  );
}
