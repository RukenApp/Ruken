<!-- Xbox Game Pass library: everything a person bought, with the game it is for. -->
<script lang="ts">
  import { onMount } from "svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStoreWords } from "../../lib/words/store/index.ts";
  import PrivateLine from "./PrivateLine.svelte";
  import { visit, words } from "./controls.svelte.ts";
  import { boughtDay } from "./dates.ts";

  let {
    load,
    now,
    rows,
    older,
  }: {
    load?: "loading" | "failed";
    now: Date;
    /** A game that is off Ruken has no `slug`. */
    rows: {
      id: string;
      name: string;
      kind: "keep" | "pass";
      boughtAt: Date;
      game: { name: string; slug: string | null; poster: string | null };
    }[];
    /** Something they own is left out until they are older. So without rows, only this tells them they did buy something. */
    older: boolean;
  } = $props();
  let language = $state(false);
  const w = words(),
    { locale } = getWords(),
    store = pickStoreWords(locale);
  const none = $derived(!rows.length && !older);
  let zone = $state("UTC");
  onMount(() => {
    zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  });
</script>

<Card open onlanguage={() => (language = true)} look="solid" title={w.owned} onclose={() => visit("/me")}>
  <section data-you="owned" data-state={load ?? (none ? "empty" : "ready")}>
    <PrivateLine />
    {#if load === "loading"}
      <Skeleton />
    {:else if load === "failed"}
      <FailedState
        onretry={() => {
          load = "loading";
          location.reload();
        }}
      />
    {:else if none}
      <EmptyState
        icon="bag"
        title={w.empty.owned[0]}
        line={w.empty.owned[1]}
        action={w.find}
        onaction={() => visit("/feed")}
      />
    {:else}
      {#each rows as { id, name, kind, boughtAt, game } (id)}
        <div class="game">
          {#if game.poster}<img src={game.poster} alt="" />{:else}<span class="art" class:gone={!game.slug}>
              <Icon name="games" />
            </span>{/if}
          <Row title={name} onclick={game.slug ? () => visit("/g/" + game.slug) : undefined}>
            {#snippet line()}
              <span class="of">
                <span class="kind">{kind === "pass" ? store.pass : store.extra}</span> · {game.slug
                  ? game.name
                  : store.own.gone(game.name)}
              </span>
              <span class="of">{store.own.bought(boughtDay(boughtAt, now, locale, zone))}</span>
            {/snippet}
          </Row>
          {#if game.slug}
            <Button aria-label={w.play(game.name)} onclick={() => visit("/play/" + game.slug)}>
              <Icon name="play" size="small" /><span class="play">{store.own.play}</span>
            </Button>
          {/if}
        </div>
      {/each}
      <footer>
        {#if older}<span>{store.own.older}</span>{/if}
        <span>{store.own.everywhere}</span>
      </footer>
    {/if}
  </section>
</Card>
<LanguagePicker solid bind:open={language} />

<style>
  section {
    display: grid;
    gap: var(--space-3);
  }
  .game {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    padding: var(--space-3) var(--space-2);
    border-radius: var(--radius-box);
    background: var(--felt-raised);
  }
  img,
  .art {
    flex: none;
    width: 6.5rem;
    aspect-ratio: 16 / 9;
    object-fit: cover;
    border-radius: var(--radius-box);
  }
  .art {
    display: grid;
    place-items: center;
    background: var(--felt);
  }
  .gone {
    opacity: 0.5;
  }
  .game :global(.row) {
    flex: 1;
    min-width: 0;
    min-height: var(--target);
    padding: 0;
    border: 0;
    background: none;
  }
  .game :global(.arrow) {
    display: none;
  }
  .of {
    display: block;
  }
  .kind {
    white-space: nowrap;
  }
  footer {
    display: grid;
    gap: var(--space-2);
    padding-bottom: var(--space-3);
    color: var(--sage);
    font-size: var(--text-sm);
  }
  @media (max-width: 37.5rem) and (orientation: portrait),
    (max-width: 29.99rem),
    (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .play {
      display: none;
    }
    .game :global(.button) {
      padding: 0 0.875rem;
    }
    img,
    .art {
      width: 5rem;
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    img,
    .art {
      width: 4rem;
    }
  }
</style>
