<script lang="ts">
  import { setContext } from "svelte";
  import { loadGrownUpGate } from "../../../features/games/games.browser.ts";
  import { loadReviewsGlance, type Summary } from "../../../features/reviews/reviews.browser.ts";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { hides } from "../../../lib/ui/hides.ts";
  import { pickReviewWords } from "../../../lib/words/reviews/index.ts";
  import { goto, invalidateAll, preloadData } from "$app/navigation";
  import { page } from "$app/state";
  import { resolve } from "$app/paths";
  import { PlayScreen, type MakeReporter, type PlayStore } from "../../../features/play/play.browser.ts";
  import { createReporter, saidYesToEvents } from "../../../features/kit/kit.browser.ts";
  import { readConsent } from "../../../features/shell/consent.ts";
  import type { pageOf } from "../../../features/store/store.browser.ts";
  import { timedFetch } from "../../../lib/machines/budget.ts";
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import Spinner from "../../../lib/ui/Spinner.svelte";
  import type { PageProps } from "./$types";
  import { tenths } from "../../../lib/words/together.ts";

  let { data }: PageProps = $props();
  const words = getWords(),
    w = pickReviewWords(words.locale);
  let score = $derived(data.score);
  const list = $derived(resolve("/g/[slug]/reviews", { slug: data.slug! }));
  async function refresh() {
    const response = await preloadData(list + "?pause=" + crypto.randomUUID());
    if (response.type !== "loaded" || !response.data.reviews) throw new Error();
    const result = response.data.reviews as Summary;
    score = result.score;
    return result;
  }
  if (!hides("reviews"))
    setContext("play-reviews", {
      body: glance,
      line: () =>
        score?.count
          ? [score.mean != null && tenths(score.mean, words.locale), w.count(score.count)].filter(Boolean).join(" · ")
          : w.none,
      short: () => (score?.mean ? tenths(score.mean, words.locale) + " · " + score.count : undefined),
    });

  let glanceTries = $state(0);
  let gateTries = $state(0);
  function retryGlance() {
    glanceTries++;
    void giveLostFocus(() => document.querySelector<HTMLDialogElement>("dialog[data-play-card][open]"));
  }

  // The store's pieces and its words come on the tap that needs them, so none of it is in the page a game starts from.
  const pieces = () => import("../../../features/store/store.browser.ts");
  let extrasTries = $state(0);
  let buyTries = $state(0);
  let view = $state.raw<ReturnType<typeof pageOf>>();
  const rows = $derived(view ? [view.pass, ...view.extras].filter(row => !!row) : []);
  // What the server couldn't read shows once it has been read here, and only if there is something in it.
  const shown = $derived(
    !!data.extras && (!data.extras.unread || rows.some(row => row.owned || row.paying || !row.over)),
  );
  async function read() {
    const response = await timedFetch(`/api/games/${data.slug}/extras`);
    if (!response.ok) throw new Error(`The extras answered ${response.status}`);
    view = await response.json();
    return rows.filter(row => row.owned);
  }
  setContext("play-store", {
    get owned() {
      return data.owned ?? null;
    },
    get there() {
      return !!data.extras;
    },
    get words() {
      return shown ? data.extras : undefined;
    },
    read,
    list: extrasList,
    card: buyCard,
    async mayOpen(code) {
      if (view?.step !== "card" || !rows.some(row => row.code === code && row.state === "buy" && !row.over))
        return false;
      await (await pieces()).loadBuyFlow();
      return true;
    },
    whole: () => void goto(resolve("/g/[slug]/store", { slug: data.slug! })),
  } satisfies PlayStore);
  const saysYes = () => saidYesToEvents(readConsent(undefined, document.cookie));
  const reporter = $derived<MakeReporter | undefined>(
    data.reports &&
      ((session, tell) =>
        // An achievement is still kept. It says so once players can see their achievements.
        createReporter(session, hides("store") ? () => {} : tell, { ...data.reports!, saysYes })),
  );
  const back = () => goto(resolve("/g/[slug]", { slug: data.slug! }), { replace: true });
  $effect(() => {
    if (data.gate?.initial !== "waiting") return;
    const poll = setInterval(() => void invalidateAll(), 3000);
    return () => clearInterval(poll);
  });
</script>

{#snippet glance(onback: () => void, onkeep: () => void)}
  {#key glanceTries}
    {#await loadReviewsGlance()}<Spinner />
    {:then ReviewsGlance}
      <ReviewsGlance
        {refresh}
        {onback}
        {onkeep}
        onall={() => goto(resolve("/g/[slug]/reviews", { slug: data.slug! }), { state: { fromPlay: true } })}
      />
    {:catch}
      {@render again(retryGlance)}
      <Button wide variant="quiet" onclick={onback}>{words.common.back}</Button>
      <Button wide data-pad-first="" onclick={onkeep}>{w.keepPlaying}</Button>
    {/await}
  {/key}
{/snippet}
{#snippet again(retry: () => void)}
  <p role="alert">{words.buy.loadFailedLine}</p>
  <Button wide variant="quiet" onclick={retry}>{words.common.tryAgain}</Button>
{/snippet}
{#snippet extrasList({ read, onbuy }: Parameters<PlayStore["list"]>[0])}
  {#key extrasTries}
    {#await pieces().then(({ loadExtrasList }) => loadExtrasList())}<Spinner />
    {:then ExtrasList}<ExtrasList store={view} {read} {onbuy} />
    {:catch}{@render again(() => extrasTries++)}{/await}
  {/key}
{/snippet}
{#snippet buyCard({ code, opened, onbought, onclose }: Parameters<PlayStore["card"]>[0])}
  {#key buyTries}
    {#await pieces().then(({ loadBuyFlow }) => loadBuyFlow()) then BuyFlow}
      {@const extra = rows.find(row => row.code === code)}
      <!-- Whoever plays an 18+ game has been checked, so the card has no marks to name. -->
      <BuyFlow
        {extra}
        step={view?.step ?? "none"}
        game={{ name: data.play!.game.name, slug: data.slug!, marks: [] }}
        playing
        {opened}
        refresh={read}
        onplay={() => onbought({ code, name: extra!.name })}
        onbought={() => onbought({ code, name: extra!.name })}
        {onclose}
      />
    {:catch}<Card open title={words.buy.loadFailed} {onclose}>{@render again(() => buyTries++)}</Card>{/await}
  {/key}
{/snippet}
{#if data.gate}
  {#key gateTries}
    {#await loadGrownUpGate()}
      <div class="loading" data-state="loading"><Spinner /></div>
    {:then GrownUpGate}
      <GrownUpGate {...data.gate} onclose={back} onplay={() => invalidateAll()} />
    {:catch}<Card open title={words.ageCheck.title} onclose={back}>{@render again(() => gateTries++)}</Card>{/await}
  {/key}
{:else if data.play}
  {#key data.play.session.id}<PlayScreen
      {...data.play}
      counts
      {reporter}
      playFrom={page.state.playFrom}
      onback={back}
    />{/key}
{/if}

<style>
  .loading {
    display: grid;
    place-items: center;
    min-height: 100dvh;
  }
</style>
