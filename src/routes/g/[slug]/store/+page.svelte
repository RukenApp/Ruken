<script lang="ts">
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { tick } from "svelte";
  import { GamePageScreen } from "../../../../features/games/games.browser.ts";
  import { loadBuyFlow, StorePage } from "../../../../features/store/store.browser.ts";
  import Button from "../../../../lib/ui/Button.svelte";
  import { tryAgain } from "../../../../lib/ui/try-again.ts";
  import Card from "../../../../lib/ui/Card.svelte";
  import { giveFocus } from "../../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import type { PageProps } from "./$types";
  let { data, params }: PageProps = $props();
  const words = getWords();

  // The address says which extra is being bought, so a reload, a sign-in and a shared link all open the same card.
  const code = $derived((page.shallow?.url ?? page.url).searchParams.get("buy"));
  const extra = $derived(code ? [data.store.pass, ...data.store.extras].find(row => row?.code === code) : undefined);
  // A store that didn't load may still sell it, so the card stays and offers to try again.
  const buying = $derived(
    !!code &&
      (extra ? extra.state === "buy" || extra.owned : data.store.state === "ready" || data.store.state === "failed"),
  );
  let flow = $derived(buying ? loadBuyFlow() : undefined);

  async function close() {
    const id = extra?.id;
    await goto(resolve("/g/[slug]/store", { slug: params.slug }), { replace: true, reset: false, invalidateAll: true });
    await tick();
    // The card gives the focus back to the button that opened it, unless that has gone or an address opened it.
    if (document.activeElement !== document.body) return;
    const row = id && document.getElementById("extra-" + id)?.closest("article");
    giveFocus(
      (row || document).querySelector<HTMLElement>("button:not(dialog *)") ??
        document.querySelector<HTMLElement>("[data-store] button, [data-game-page] button"),
    );
  }
</script>

<GamePageScreen
  game={data.game}
  inner="store"
  onback={() => goto(resolve("/g/[slug]", { slug: params.slug }))}
  visit={path => goto(path === "/search" ? resolve("/search") : resolve("/feed"))}
>
  {#snippet store()}
    {#if data.game.state === "ready"}
      <StorePage
        store={data.store}
        retry={invalidateAll}
        onbuy={code =>
          goto(resolve(`/g/[slug]/store?buy=${code}`, { slug: params.slug }), {
            shallow: true,
            replace: true,
            reset: false,
          })}
      />
      {#if flow}
        {#key code}
          {#await flow then BuyFlow}
            <BuyFlow
              {extra}
              failed={data.store.state === "failed"}
              step={data.store.step}
              game={data.game}
              result={data.result}
              refresh={invalidateAll}
              onclose={close}
              onplay={() => goto(resolve("/play/[slug]", { slug: params.slug }))}
            />
          {:catch}
            <Card open title={words.buy.loadFailed} onclose={close}>
              <p role="alert" data-state="failed">{words.buy.loadFailedLine}</p>
              {#snippet actions()}<Button wide onclick={() => tryAgain(() => (flow = loadBuyFlow()))}>
                  {words.common.tryAgain}
                </Button>{/snippet}
            </Card>
          {/await}
        {/key}
      {/if}
    {/if}
  {/snippet}
</GamePageScreen>
