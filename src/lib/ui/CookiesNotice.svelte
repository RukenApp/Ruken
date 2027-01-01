<!-- The cookies notice (components.md section 6; getting-in.md; owner card 2026-12-11 22:55 UTC): sign-in cookies
     always stay and need no yes. It is a small card on the page, never over all of it: one question with No thanks and Yes,
     the same size. Choose turns it to the two switches and Save, and "What always stays" to the list of what stays.
     Settings and the Cookies page offer the same two switches. Reference: Xbox Game Pass. -->
<script lang="ts">
  import { tick } from "svelte";
  import LanguageButton from "./LanguageButton.svelte";
  import Button from "./Button.svelte";
  import IconButton from "./IconButton.svelte";
  import Switch from "./Switch.svelte";
  import { getWords } from "./words.ts";
  import { giveFocus } from "./give-focus.ts";

  const words = getWords();

  let {
    breaks = $bindable(false),
    likes = $bindable(false),
    view = $bindable("ask"),
    now = "rest",
    onlanguage,
    onsave,
    onwhole,
  }: {
    breaks?: boolean;
    likes?: boolean;
    view?: "ask" | "choices" | "keep";
    now?: "rest" | "saving" | "failed";
    onlanguage?: () => void;
    onsave?: (choices: { breaks: boolean; likes: boolean }) => void;
    onwhole?: () => void;
  } = $props();
  const c = words.cookies;
  let notice: HTMLElement;
  const busy = $derived(now === "saving" ? "busy" : "rest");
  function answer(yes: boolean) {
    breaks = likes = yes;
    onsave?.({ breaks, likes });
  }
  export async function turn(next: "ask" | "choices" | "keep") {
    view = next;
    await tick();
    giveFocus(notice?.querySelector<HTMLElement>("[data-pad-first], .end button"));
  }
</script>

<section
  bind:this={notice}
  class="notice rk-solid"
  aria-labelledby="rk-cookies-title"
  data-state={view === "keep" || now === "rest" ? view : now}
  data-view={view}
>
  {#if view !== "keep"}
    <header>
      <h2 id="rk-cookies-title">{c.title}</h2>
      {#if view === "ask"}<Button variant="link" onclick={() => turn("choices")}>{c.choose}</Button>{/if}
      <LanguageButton current onclick={onlanguage} />
    </header>
  {/if}
  {#if view === "ask"}
    <p>{c.ask}</p>
    <div class="end">
      <Button variant="quiet" state={busy} busyWord={words.common.saving} onclick={() => answer(false)}>{c.no}</Button>
      <Button variant="quiet" state={busy} busyWord={words.common.saving} onclick={() => answer(true)}>{c.yes}</Button>
    </div>
  {:else if view === "choices"}
    <p>{c.line}</p>
    <div class="switches">
      <Switch bind:checked={breaks} title={c.breaks.title} line={c.breaks.line} />
      <Switch bind:checked={likes} title={c.likes.title} line={c.likes.line} />
    </div>
    <p class="note">{c.note}</p>
    <div class="end">
      <Button
        wide
        state={now === "saving" ? "busy" : now}
        busyWord={words.common.saving}
        onclick={() => onsave?.({ breaks, likes })}
      >
        {c.save}
      </Button>
      <Button variant="link" onclick={() => turn("keep")}>{c.keep}</Button>
    </div>
  {:else}
    <header>
      <IconButton icon="back" label={words.common.back} onclick={() => turn("choices")} data-pad-back="" />
      <h2 id="rk-cookies-title">{c.keep}</h2>
    </header>
    <dl>
      {#each c.keeps as keep (keep.title)}<div>
          <dt>{keep.title}</dt>
          <dd>{keep.line}</dd>
        </div>{/each}
    </dl>
    <p class="note">{c.keepNote}</p>
    <Button wide onclick={() => turn("choices")} data-pad-first="">{c.back}</Button>
    <Button variant="link" onclick={onwhole}>{c.whole}</Button>
  {/if}
</section>

<style>
  .notice {
    display: grid;
    gap: 0.625rem;
    width: 100%;
    max-height: calc(100dvh - 2 * var(--space-3) - var(--notice-clear, var(--window-top)));
    overflow: auto;
    scroll-padding-block: var(--space-2);
    padding: 1.25rem;
    border: var(--line) solid var(--felt-raised);
    border-radius: var(--radius-card-beside);
    background: var(--felt);
    color: var(--chalk);
    box-shadow: var(--card-shadow);
  }
  header {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  h2 {
    flex: 1;
    margin: 0;
    font: var(--weight-text) var(--title-sm) / var(--line-tight) var(--font-display);
  }
  p {
    margin: 0;
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    text-wrap: pretty;
  }
  .switches {
    display: grid;
    gap: var(--space-2);
  }
  .switches :global([role="switch"]) {
    min-height: var(--target);
    padding-inline: var(--space-3);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
  }
  .switches :global(small) {
    text-wrap: balance;
  }
  .note {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  .end {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
  }
  .end > :global(*) {
    flex: 1 1 8rem;
    min-width: 0;
  }
  /* No thanks and Yes stay the same width, however long either word is. */
  .notice[data-view="ask"] .end {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .notice[data-view="ask"] .end > :global(*) {
    padding-inline: var(--space-2);
  }
  .notice[data-view="choices"] .end > :global(:last-child) {
    flex: 0 1 auto;
    padding-inline: 0;
    font-size: var(--text-md);
  }
  dl {
    display: grid;
    gap: var(--space-3);
    margin: 0;
  }
  dl div {
    border-top: var(--line) solid var(--wash);
    padding-top: var(--space-2);
  }
  dt {
    font: var(--weight-strong) var(--text-md) / 1.3 var(--font-text);
  }
  dd {
    margin: 0;
    color: var(--sage);
    font: var(--weight-text) var(--text-sm) / 1.4 var(--font-text);
  }
  @media (max-height: 35rem) and (orientation: portrait) {
    dl {
      gap: var(--space-1);
    }
    dl div {
      padding-top: var(--space-1);
    }
    dt,
    dd {
      line-height: var(--line-tight);
    }
  }
  /* On a phone the first line starts beside the title, and Language is the globe alone. */
  @media (max-width: 37.5rem) and (orientation: portrait),
    (max-width: 29.99rem),
    (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .notice {
      padding: var(--space-3);
      gap: var(--space-2);
    }
    .notice[data-view="choices"] {
      grid-template-columns: minmax(0, 1fr) var(--target-small);
    }
    .notice[data-view="choices"] > :global(*) {
      grid-column: 1 / -1;
    }
    .notice[data-view="choices"] header {
      display: contents;
    }
    .notice[data-view="choices"] h2 {
      grid-area: 1 / 1;
      padding-left: var(--space-1);
    }
    .notice[data-view="choices"] header :global(.lang) {
      grid-area: 1 / 2 / span 2;
    }
    header :global(.lang) {
      width: var(--target-small);
      min-width: 0;
      padding: 0;
    }
    header :global(.word) {
      display: none;
    }
    .notice[data-view="choices"] > header + p {
      grid-area: 2 / 1;
      padding-left: var(--space-1);
      font-size: var(--text-sm);
    }
    .notice[data-view="choices"] .note {
      display: none;
    }
    .notice[data-view="ask"] p {
      font-size: var(--text-sm);
    }
    .switches :global([role="switch"]) {
      min-height: var(--target-small);
      padding-block: var(--space-1);
    }
    .switches :global(.words) {
      gap: 0;
      font-size: var(--text-sm);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    dl {
      grid-template-columns: 1fr 1fr;
      gap: var(--space-2);
    }
  }
  @media (max-height: 22rem) and (min-width: 30rem) and (orientation: landscape) {
    .switches {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
