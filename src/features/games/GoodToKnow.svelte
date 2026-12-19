<!-- Xbox Game Pass game details. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import type { GamePage } from "./page.ts";
  let { game }: { game: GamePage } = $props();
  const words = getWords(), w = words.gamePage;
  const format = makeFormat({ language: words.locale, timeZone: "America/Chicago" });
  const size = new Intl.NumberFormat(words.locale, { style: "unit", unit: "megabyte", maximumFractionDigits: 2 });
  const list = new Intl.ListFormat(words.locale);
  const rows = $derived([
    [w.age, [w.ages[game.age], ...game.marks.filter(m => m !== "none").map(m => w.marks[m])].join(" · ")],
    [w.controls, list.format([w.gamepad, game.controls.includes("touch") && w.touch,
      game.controls.includes("keyboard_mouse") && w.keyboard].filter((value): value is string => !!value))],
    [w.players, list.format(game.players)], [w.languages, list.format(game.languages)],
    [w.released, game.released && format.date(game.released) + " · " + format.release(game.released).time],
    [w.size, size.format(game.bytes / 1000000)],
  ]);
</script>
<dl>
  {#each rows as [label, value] (label)}<div><dt>{label}</dt><dd>{value || w.dash}</dd></div>{/each}
</dl>
<style>
  dl { display: grid; gap: var(--space-3); margin: 0; }
  dt { font-size: var(--text-sm); color: var(--pg-soft); }
  dd { margin: 0; font-weight: var(--weight-strong); }
</style>
