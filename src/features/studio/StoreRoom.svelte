<!-- Xbox Game Pass, studio.html#r-store -->
<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import StatePill from "../../lib/ui/StatePill.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { LOOKS, rowOf, type Closed, type MyExtra } from "./extras.ts";
  import "./studio.css";

  let { visit = (path: string) => location.assign(path), slug, name, extras, closed }: {
    visit?: (path: string) => void;
    slug: string; name: string; /** Null when they didn't load. */ extras: MyExtra[] | null;
    closed: Closed;
  } = $props();
  const { locale } = getWords(), w = pickSellingWords(locale);
  const base = $derived("/make/" + slug);
  /** Nothing is added while the game is off. */
  const adds = $derived(closed !== "gameOff");
  const add = () => visit(base + "/store/new");
  let trying = $state(false);
  async function retry() {
    trying = true;
    await invalidateAll();
    trying = false;
  }
</script>

<section class="studio rk-solid" data-store-room data-state={!extras ? "failed" : extras.length ? "ready" : "empty"}>
  <a href={resolve(base)}><Icon name="back" />{name}</a>
  <div class="split">
    <h1>{w.store.title}</h1>
    {#if extras?.length && adds}<Button onclick={add}>{w.store.add}</Button>{/if}
  </div>
  {#if closed}<p class="panel" data-closed={closed}>{w.store[closed]}</p>{/if}
  {#if !extras}
    <FailedState title={w.store.failed} line={w.connection} {trying} onretry={retry} />
  {:else if !extras.length}
    <EmptyState icon="bag" title={w.store.empty} line={w.store.emptyLine} />
    {#if adds}<div class="split middle"><Button onclick={add}>{w.store.add}</Button></div>{/if}
  {:else}
    <p class="hint">{w.store.line(name)}</p>
    <div class="panel extras">
      {#each extras as extra (extra.id)}
        {@const row = rowOf(extra, w, locale)}
        <div data-listing={LOOKS[extra.state][0]}>
          {#snippet picture()}<img src={extra.picture} alt="" />{/snippet}
          {#snippet line()}
            <span class="said">{row.line}</span>
            <span class="pills">
              <StatePill kind={LOOKS[extra.state][1]} word={extra.words} />
              {#if extra.change}<StatePill kind={LOOKS[extra.change.state][1]} word={w.extra.change + ": " + extra.change.words} />{/if}
            </span>
          {/snippet}
          <Row title={row.title} {line} value={row.price} icon="bag" picture={extra.picture ? picture : undefined}
            href={resolve(base + "/store/" + extra.id)} />
          {#if extra.why}<p class="why" data-why>{extra.why}</p>{/if}
        </div>
      {/each}
    </div>
    <p class="hint">{w.store.noRefunds}</p>
  {/if}
</section>

<style>
  .extras { display: grid; padding: var(--space-3); }
  .extras :global(.row) { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; gap: var(--space-3); padding: var(--space-3) var(--space-2); }
  .extras > :first-child :global(.row) { border-top: 0; }
  .extras :global(.value) { color: var(--chalk); font: var(--weight-strong) var(--text-lg) / 1 var(--font-text); }
  .extras :global(:is(.words, .title)) { min-width: 0; }
  img { width: calc(1.6 * var(--target)); height: var(--target); object-fit: cover; border-radius: var(--radius-box); }
  .middle { justify-content: center; }
  .said { display: block; }
  .why { padding: 0 var(--space-2) var(--space-3); }
  .pills { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-2); }
  @media (max-width: 37.5rem) {
    .extras :global(.row) { grid-template-columns: auto minmax(0, 1fr) auto; }
    .extras :global(.value) { grid-column: 2; grid-row: 2; }
    .extras :global(.arrow) { grid-column: 3; grid-row: 1; }
  }
</style>
