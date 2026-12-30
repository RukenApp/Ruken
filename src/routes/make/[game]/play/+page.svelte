<script lang="ts">
  import { setContext } from "svelte";
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { LazyGrownUpGate } from "../../../../features/games/games.browser.ts";
  import { PlayScreen, type PlayStore } from "../../../../features/play/play.browser.ts";
  import { TryStage } from "../../../../features/playtest/playtest.browser.ts";
  import { createTestReporter } from "../../../../features/kit/kit.browser.ts";
  import { loadBuyFlow, loadExtrasList, pageOf } from "../../../../features/store/store.browser.ts";
  import Button from "../../../../lib/ui/Button.svelte";
  import Card from "../../../../lib/ui/Card.svelte";
  import Spinner from "../../../../lib/ui/Spinner.svelte";
  import { getWords } from "../../../../lib/ui/words.ts";
  import { pickStoreWords } from "../../../../lib/words/store/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const words = getWords(),
    w = pickStoreWords(words.locale);
  const back = () =>
    data.version
      ? goto(resolve("/make/[game]/versions/[edition]", { game: data.slug, edition: data.version }), { replace: true })
      : goto(resolve(data.fromTry ? "/make/[game]/try" : "/make/[game]/check", { game: data.slug }), { replace: true });
  $effect(() => {
    if (data.gate?.initial !== "waiting") return;
    const poll = setInterval(() => void invalidateAll(), 3000);
    return () => clearInterval(poll);
  });

  // The maker's own test (spec slice 9, section 6.4). What they buy is known here and nowhere else, so nothing is sent, and each
  // time they open the page everything is locked again.
  let bought = $state.raw<string[]>([]);
  const view = $derived(
    data.gate
      ? undefined
      : {
          heading: w.card.test,
          ...pageOf(
            { ...data.store, rows: data.store.rows.map(row => ({ ...row, owned: bought.includes(row.code) })) },
            data.play.game.maker,
            w,
            words.locale,
          ),
        },
  );
  const rows = $derived(view ? [view.pass, ...view.extras].filter(row => !!row) : []);
  let tries = $state(0);
  setContext("play-store", {
    test: true,
    get owned() {
      return bought;
    },
    get there() {
      return rows.length > 0;
    },
    get words() {
      return rows.length ? { title: w.playing.extras } : undefined;
    },
    read: async () => rows.filter(row => row.owned),
    async mayOpen(code) {
      if (!rows.some(row => row.code === code && row.state === "buy")) return false;
      await loadBuyFlow();
      return true;
    },
    list: extrasList,
    card: buyCard,
  } satisfies PlayStore);
</script>

{#snippet again()}
  <p role="alert">{words.buy.loadFailedLine}</p>
  <Button wide variant="quiet" onclick={() => tries++}>{words.common.tryAgain}</Button>
{/snippet}
{#snippet extrasList({ onbuy }: Parameters<PlayStore["list"]>[0])}
  {#key tries}
    {#await loadExtrasList()}<Spinner />
    {:then ExtrasList}<ExtrasList store={view} {onbuy} />
    {:catch}{@render again()}{/await}
  {/key}
{/snippet}
{#snippet buyCard({ code, opened, onbought, onclose }: Parameters<PlayStore["card"]>[0])}
  {#key tries}
    {#await loadBuyFlow() then BuyFlow}
      {@const extra = rows.find(row => row.code === code)}
      <BuyFlow
        test
        {extra}
        step="card"
        game={{ name: data.play!.game.name, slug: data.slug, marks: [] }}
        playing
        {opened}
        {onclose}
        onbought={() => {
          bought = [...bought, code];
          onbought({ code, name: extra!.name });
        }}
      />
    {:catch}<Card open title={words.buy.loadFailed} {onclose}>{@render again()}</Card>{/await}
  {/key}
{/snippet}
{#if data.gate}
  <LazyGrownUpGate {...data.gate} onclose={back} onplay={() => invalidateAll()} />
{:else}
  {#key data.play.session.id}<TryStage>
      <PlayScreen {...data.play} reporter={createTestReporter(data.awards)} onback={back} />
    </TryStage>{/key}
{/if}
