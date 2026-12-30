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
  import LockButton from "./LockButton.svelte";
  import PickBox from "./PickBox.svelte";
  import type { HeldRow } from "./rooms/held.browser.ts";
  import { waited } from "./views.ts";

  let {
    row,
    now,
    picked,
    seen,
    press,
    going,
    harm,
    note,
    gone = false,
    clear = false,
    onseen,
    onpick,
    onshow,
    onkeep,
    onlock,
  }: {
    row: HeldRow;
    now: number;
    picked: boolean;
    press: "rest" | "busy" | "disabled";
    note?: string;
    gone?: boolean;
    /** The picture was opened, so a person can say that it is fine. */
    seen: boolean;
    /** Which of its two buttons was pressed, while that is on its way. */
    going?: "show" | "keep-out" | "lock";
    /** What to do about one that could harm a child, said before any button is pressed. */
    harm: string;
    /** For the catalogue: starts with the blur off. */
    clear?: boolean;
    onseen: () => void;
    onpick: () => void;
    onshow: (event: MouseEvent) => void;
    onkeep: (event: MouseEvent) => void;
    onlock: (event: MouseEvent) => void;
  } = $props();
  const stop = $props.id();
  const { locale } = getWords();
  const { held: w, shell } = pickStaffWords(locale);
  const title = $derived(w[row.kind](row.name));
  const stateOf = (button: typeof going) => (press === "busy" && going !== button ? "disabled" : press);
</script>

<article data-held={row.id} data-state={gone ? "gone" : press}>
  {#if !gone && !row.own}<div class="corner">
      <PickBox on={picked} about={stop + "name"} disabled={press !== "rest"} onclick={onpick} />
    </div>{/if}
  <span id={stop + "name"} hidden>{title}</span>
  <Tile {title}>
    {#if gone}<p role="status">{note}</p>
    {:else}
      {#if row.picture}
        <BlurredPicture src={row.picture} {title} {clear} {onseen} />
      {:else}
        <span class="shot"><Icon name="link" size="big" /></span>
        {#if row.link}<p><b>{row.link.title}</b><br />{row.link.url}</p>{/if}
      {/if}
      {#if row.said}<p><b>{w.said}</b><br />{row.said === "unsafe" ? w.reasons.unsafe : w.checks[row.said]}</p>{/if}
      {#if row.hidden}<small>{w.hiddenBy}</small>{/if}
      {#if row.ai}<AIFinding view={row.ai} would="media" reasons={w.reasons} flat />{/if}
      <small>
        {#if row.handle}<a href={resolve("/[handle=at]", { handle: "@" + row.handle })}>
            {shell.address(row.handle)}
          </a><br />{/if}
        <time datetime={row.since}>{waited(row.since, now, locale)}</time>
      </small>
      {#if row.own === "other"}<p>{w.own}</p>
      {:else}
        {#if note}<p role="alert">{note}</p>{/if}
        <p class="stop" id={stop}>{harm}</p>
        {#if row.picture}<LockButton state={stateOf("lock")} onclick={onlock} />{/if}
        <Button
          wide
          variant="quiet"
          aria-describedby={stop}
          state={!seen && row.picture ? "disabled" : stateOf("show")}
          busyWord={shell.saving}
          onclick={onshow}
        >
          {w.show}
        </Button>
        <Button wide state={stateOf("keep-out")} busyWord={shell.saving} onclick={onkeep}>{w.keep}</Button>
      {/if}
    {/if}
  </Tile>
</article>

<style>
  article {
    position: relative;
    display: grid;
    min-width: 0;
  }
  /* Level with the title, which keeps clear of it. */
  .corner {
    position: absolute;
    z-index: 1;
    top: var(--space-2);
    right: var(--space-2);
  }
  .corner ~ :global(.tile .top) {
    min-height: calc(var(--target) - var(--space-4));
    padding-right: var(--target);
  }
  .shot {
    display: grid;
    place-items: center;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border-radius: var(--radius-field);
    background: var(--felt);
  }
  a {
    display: inline-grid;
    align-items: center;
    min-width: var(--target);
    min-height: var(--target);
    color: var(--pay-light);
  }
  .stop {
    color: var(--coral-light);
    font-weight: var(--weight-strong);
    line-height: var(--line-tight);
  }
  b {
    font-weight: var(--weight-strong);
  }
</style>
