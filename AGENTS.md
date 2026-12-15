<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Browser and Apple touch icons are local files in public/ referenced by the root head; never restore the template favicon.ico. Why: all tabs use the Math Lab brand instead of the Lovable heart.
- Shared brand artwork is imported through this project's own asset pointer, not another project's URL. Why: logo assets must resolve independently on this site's preview and published pages.
- Percent maths (totals, the 100% cap, input cleaning) lives in `src/lib/percent-strips.ts` with tests in `src/test/percent-strips.test.ts`; components only render. Why: the rules stay testable without a browser.
- Block values are stored once per block size, never per block. Why: every block of one size must always show the same value.
- Block widths are plain percentages of one shared full-width container, with no flex gap. Why: gaps or side padding break the proportions between the wall and the strips.
- Each block size has its own `--block-<size>` color token in `src/styles.css`. Why: sizes must stay visually distinct and restylable in one place.
- Challenge rules (making questions, hints, answer checking) live in `src/lib/challenges.ts` with tests in `src/test/challenges.test.ts`; `ChallengePanel` only renders. Why: same reason as the percent maths.
- Hints and feedback never state the answer or a block's value beyond the given fact. The place value pop-up may show the digits in their new places, but never writes the result out as a number in text. Why: students must do the working-out themselves.
- A rejected block value or stack label is shown in the centered `Dialog` in `PercentStrips`, never in a fixed bar or toast. Why: messages at the screen edge were missed by students.
- Place value maths (when the chart is offered, where digits sit) lives in `src/lib/place-value.ts` with tests in `src/test/place-value.test.ts`; `PlaceValueHelp` only renders. Why: same reason as the percent maths.
- A label typed on a whole stack is a fact checked by the same rules in `src/lib/percent-strips.ts` as block values, and is cleared when its stack's blocks change. Why: a label only describes the blocks it was typed for, and nothing on screen may contradict the starting number.
- Ratio table rules (which columns show, which are highlighted, where arrows come from) live in `src/lib/ratio-table.ts` with tests in `src/test/ratio-table.test.ts`; `RatioTableConnection` only renders and reads the workspace state through props. Why: the table is a second view of the blocks and must never own or change their state.
- The two-row ratio table markup lives only in `RatioTableGrid`; `RatioTableConnection` and `RatioTablePuzzles` pass it columns. Why: the workspace table and the puzzles must always look the same.
- Ratio puzzle rules (making puzzles, checking picks, blanks and answers, hints) live in `src/lib/ratio-puzzles.ts` with tests in `src/test/ratio-puzzles.test.ts`; `RatioTablePuzzles` only renders. Why: same reason as the percent maths.
- Top-level tabs are routes listed in `LabNav`, rendered once in `__root.tsx`; the logo is `MathLabLogo` and block colors come from `src/lib/block-style.ts`. Why: a new tab or restyle is one edit, and every tab has its own address.
