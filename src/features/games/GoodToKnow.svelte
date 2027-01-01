<!-- Xbox Game Pass game details. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import { pickGamePageWords } from "../../lib/words/gamepage/index.ts";
  import type { GamePage } from "./page.ts";
  let { game, soon = false }: { game: GamePage; soon?: boolean } = $props();
  const words = getWords(),
    w = words.gamePage,
    copy = pickGamePageWords(words.locale);
  const format = makeFormat({ language: words.locale, timeZone: "America/Chicago" });
  const list = new Intl.ListFormat(words.locale);
  const rows = $derived(
    [
      [
        w.age,
        [
          w.ages[game.age],
          ...(game.why.length ? game.why : game.marks.filter(m => m !== "none").map(m => w.marks[m])),
        ].join(" · "),
      ],
      [
        w.controls,
        list.format(
          [
            w.gamepad,
            game.controls.includes("touch") && w.touch,
            game.controls.includes("keyboard_mouse") && w.keyboard,
          ].filter((value): value is string => !!value),
        ),
      ],
      [copy.also, list.format(game.also)],
      [w.players, list.format(game.players)],
      [w.languages, list.format(game.languages)],
      // Before its day, the top of the page says when it comes out, in the player's own time.
      [w.released, !soon && game.released && format.date(game.released) + " · " + format.release(game.released).time],
    ].filter(([, value]) => value),
  );
</script>

<dl>
  {#each rows as [label, value] (label)}<div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>{/each}
</dl>

<style>
  dl {
    display: grid;
    gap: var(--space-3);
    margin: 0;
  }
  dt {
    font-size: var(--text-sm);
    color: var(--pg-soft);
  }
  dd {
    margin: 0;
    font-weight: var(--weight-strong);
  }
</style>
