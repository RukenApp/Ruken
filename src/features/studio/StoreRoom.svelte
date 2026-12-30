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
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  let {
    visit = (path: string) => location.assign(path),
    slug,
    name,
    extras,
    yours = {},
    closed,
  }: {
    visit?: (path: string) => void;
    slug: string;
    name: string;
    /** Null when they didn't load. */ extras: MyExtra[] | null;
    /** What each made its maker in cents, by its id. One with nothing to say isn't in it. */ yours?: Record<
      string,
      number
    >;
    closed: Closed;
  } = $props();
  const { locale } = getWords(),
    w = pickSellingWords(locale);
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

{#snippet more()}<Button onclick={add}><Icon name="plus" size="small" />{w.store.add}</Button>{/snippet}

<RoomTop href={base} label={name} />
<section class="studio rk-solid" data-store-room data-state={!extras ? "failed" : extras.length ? "ready" : "empty"}>
  <div class="split">
    <h1>{w.store.title}</h1>
    {#if extras?.length && adds}{@render more()}{/if}
  </div>
  {#if closed}<p class="panel" data-closed={closed}>{w.store[closed]}</p>{/if}
  {#if !extras}
    <FailedState title={w.store.failed} line={w.connection} {trying} onretry={retry} />
  {:else if !extras.length}
    <div class="panel none">
      <EmptyState icon="bag" title={w.store.empty} line={w.store.emptyLine} />
      {#if adds}{@render more()}{/if}
    </div>
  {:else}
    <p class="hint">{w.store.line(name)}</p>
    <div class="panel extras">
      {#each extras as extra (extra.id)}
        {@const row = rowOf(extra, w, locale, yours[extra.id])}
        <div data-listing={LOOKS[extra.state][0]}>
          {#snippet picture()}<img src={extra.picture} alt="" />{/snippet}
          {#snippet line()}
            <span class="said">{row.line}</span>
            <span class="pills">
              <StatePill kind={LOOKS[extra.state][1]} word={extra.words} />
              {#if extra.change}<StatePill
                  kind={LOOKS[extra.change.state][1]}
                  word={w.extra.change + ": " + extra.change.words}
                />{/if}
            </span>
          {/snippet}
          <Row
            title={row.title}
            {line}
            value={row.price}
            icon="bag"
            picture={extra.picture ? picture : undefined}
            href={resolve(base + "/store/" + extra.id)}
          />
          {#if extra.why}<p class="why" data-why>{extra.why}</p>{/if}
        </div>
      {/each}
    </div>
  {/if}
  {#if extras}<p class="hint">{w.store.noRefunds}</p>{/if}
</section>

<style>
  .extras {
    display: grid;
    padding: var(--space-3);
  }
  .extras :global(.row) {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto auto;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-2);
  }
  .extras > :first-child :global(.row) {
    border-top: 0;
  }
  .extras :global(.value) {
    color: var(--chalk);
    font: var(--weight-strong) var(--text-lg) / 1 var(--font-text);
  }
  .extras :global(:is(.words, .title)) {
    min-width: 0;
  }
  img {
    width: calc(1.6 * var(--target));
    height: var(--target);
    object-fit: cover;
    border-radius: var(--radius-box);
  }
  .said {
    display: block;
  }
  .none {
    display: grid;
    justify-items: center;
  }
  .why {
    padding: 0 var(--space-2) var(--space-3);
  }
  .pills {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
  /* As drawn: the state on the right where there is room, and under the words on a phone. */
  @media (min-width: 37.5625rem) {
    .extras :global(.row) {
      grid-template: "pic title value arrow" auto "pic said pills arrow" auto / auto minmax(0, 1fr) auto auto;
      gap: var(--space-1) var(--space-3);
    }
    .extras :global(:is(.words, .line)) {
      display: contents;
    }
    .extras :global(.pic) {
      grid-area: pic;
      align-self: center;
    }
    .extras :global(.title) {
      grid-area: title;
      align-self: end;
    }
    .extras :global(.value) {
      grid-area: value;
      justify-self: end;
      align-self: end;
    }
    .extras :global(.arrow) {
      grid-area: arrow;
    }
    .said {
      grid-area: said;
      align-self: start;
      color: var(--sage);
      font-size: var(--text-sm);
    }
    .pills {
      grid-area: pills;
      justify-content: end;
      align-self: start;
      max-width: 13rem;
      margin: 0;
    }
  }
  @media (max-width: 37.5rem) {
    .split > :global(.button) {
      flex: 1 0 100%;
    }
    .none {
      justify-items: stretch;
    }
    .extras :global(.row) {
      grid-template-columns: auto minmax(0, 1fr) auto;
    }
    .extras :global(.value) {
      grid-column: 2;
      grid-row: 2;
    }
    .extras :global(.arrow) {
      grid-column: 3;
      grid-row: 1;
    }
  }
</style>
