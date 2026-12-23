<!-- Xbox Game Pass tile, staff.html #holdp. One picture, banner or link a check held, with its own call. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import AIFinding from "./AIFinding.svelte";
  import BlurredPicture from "./BlurredPicture.svelte";
  import type { HeldRow } from "./rooms/held.browser.ts";
  import { waited } from "./views.ts";

  let { row, now, picked, press, going, harm, note, gone = false, clear = false, onpick, onshow, onkeep, onlock }: {
    row: HeldRow; now: number; picked: boolean; press: "rest" | "busy" | "disabled"; note?: string; gone?: boolean;
    /** Which of its two buttons was pressed, while that is on its way. */
    going?: "show" | "keep-out" | "lock";
    /** What to do about one that could harm a child, said before any button is pressed. */
    harm: string;
    /** For the catalogue: starts with the blur off. */
    clear?: boolean;
    onpick: () => void; onshow: (event: MouseEvent) => void; onkeep: (event: MouseEvent) => void; onlock: (event: MouseEvent) => void;
  } = $props();
  const stop = $props.id();
  const { locale } = getWords();
  const { held: w, queue, shell } = pickStaffWords(locale);
  const title = $derived(w[row.kind](row.name));
  const stateOf = (button: typeof going) => press === "busy" && going !== button ? "disabled" : press;
</script>

<article data-held={row.id} data-state={gone ? "gone" : press}>
  <Tile {title}>
    {#if gone}<p role="status">{note}</p>
    {:else}
      {#if row.picture}
        <BlurredPicture src={row.picture} {title} {clear} />
      {:else}
        <span class="shot"><Icon name="link" size="big" /></span>
        {#if row.link}<p><b>{row.link.title}</b><br />{row.link.url}</p>{/if}
      {/if}
      {#if row.said}<p><b>{w.said}</b><br />{row.said === "unsafe" ? w.reasons.unsafe : w.checks[row.said]}</p>{/if}
      {#if row.ai}<AIFinding view={row.ai} would="media" flat />{/if}
      <small>
        {#if row.handle}<a href={resolve("/[handle=at]", { handle: "@" + row.handle })}>{shell.address(row.handle)}</a><br />{/if}
        <time datetime={row.since}>{waited(row.since, now, locale)}</time>
      </small>
      {#if row.own === "other"}<p>{w.own}</p>
      {:else}
        {#if note}<p role="alert">{note}</p>{/if}
        <p class="stop" id={stop}>{harm}</p>
        {#if !row.own}
          <Button wide variant="quiet" aria-pressed={picked} state={press === "rest" ? "rest" : "disabled"} onclick={onpick}>
            {#if picked}<Icon name="check" size="small" />{/if}{queue.pick}
          </Button>
        {/if}
        <Button wide variant="quiet" aria-describedby={stop} state={stateOf("show")} busyWord={shell.saving} onclick={onshow}>{w.show}</Button>
        <Button wide state={stateOf("keep-out")} busyWord={shell.saving} onclick={onkeep}>{w.keep}</Button>
        {#if row.picture}<Button wide variant="remove" state={stateOf("lock")} busyWord={shell.saving} onclick={onlock}>{w.lock}</Button>{/if}
      {/if}
    {/if}
  </Tile>
</article>

<style>
  article { display: grid; min-width: 0; }
  .shot { display: grid; place-items: center; aspect-ratio: 16 / 9; overflow: hidden; border-radius: var(--radius-field); background: var(--felt); }
  a { display: inline-grid; align-items: center; min-width: var(--target); min-height: var(--target); color: var(--pay-light); }
  .stop { color: var(--coral-light); font-weight: var(--weight-strong); line-height: var(--line-tight); }
  b { font-weight: var(--weight-strong); }
  article :global(.remove) { color: var(--coral-light); line-height: var(--line-tight); }
  article :global(button[aria-pressed="true"]) { background: var(--felt-deep); color: var(--pay-light); box-shadow: inset 0 0 0 var(--line) var(--pay-light); }
</style>
