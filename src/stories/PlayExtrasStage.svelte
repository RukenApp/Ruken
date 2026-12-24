<!-- The paused card with a store, wired as /play/[slug] wires it. `reads` is what comes of reading the store. -->
<script lang="ts">
  import { setContext, untrack } from "svelte";
  import { PlayScreen, type PlayStore } from "../features/play/play.browser.ts";
  import { loadBuyFlow, loadExtrasList, pageOf } from "../features/store/store.browser.ts";
  import { words as w } from "../lib/words/store/en.ts";
  import wide from "./clips/wide.mp4";
  import shot from "../../tests/support/sample-game/0.jpg";

  type Store = Parameters<typeof pageOf>[0];
  type Row = Store["rows"][number];
  let { panel = "extras", reads = "ready", rows = [], ...more }: {
    panel?: "open" | "extras"; reads?: "loading" | "ready" | "failed"; rows?: Partial<Row>[]; offline?: boolean; state?: Store["state"];
  } = $props();
  const row = (one: Partial<Row>): Row => ({ id: one.name!, code: "frog-island", kind: "keep", name: "", says: "8 new levels", priceCents: 299, version: 1,
    picture: shot, lastDay: null, owned: false, over: false, paying: null, pressed: false, ...one });
  const state = untrack(() => more.state ?? "open");
  const view = untrack(() => pageOf({ state, step: state === "open" ? "card" : "none", rows: rows.map(row) }, "Pixel Fern", w, "en"));
  const all = [view.pass, ...view.extras].filter(one => !!one);
  const game = { name: "Moss Runner", maker: "Pixel Fern", slug: "moss-runner", id: "moss", clips: [{ src: wide, shape: "wide", poster: "" }] };

  setContext("play-store", {
    owned: all.filter(one => one.owned).map(one => one.code),
    there: true,
    words: { title: w.playing.extras, whole: w.playing.whole },
    async read() {
      if (reads === "failed") throw new Error("no answer");
      return all.filter(one => one.owned);
    },
    mayOpen: async () => false, list, card, whole() {},
  } satisfies PlayStore);
</script>
{#snippet list({ read, onbuy }: Parameters<PlayStore["list"]>[0])}
  {#await loadExtrasList() then ExtrasList}
    <!-- A read that never ends would turn into one that failed. -->
    {#if reads === "loading"}<ExtrasList {onbuy} />{:else}<ExtrasList store={view} {read} {onbuy} />{/if}
  {/await}
{/snippet}
{#snippet card({ code, opened, onbought, onclose }: Parameters<PlayStore["card"]>[0])}
  {@const extra = all.find(one => one.code === code)}
  {#await loadBuyFlow() then BuyFlow}
    <BuyFlow {extra} step={view.step} game={{ ...game, marks: [] }} playing {opened} onbought={() => onbought({ code, name: extra!.name })} {onclose} />
  {/await}
{/snippet}
<PlayScreen {game} frameUrl="" session={{ id: "", token: "" }} onback={() => {}} sample={{ state: "paused", panel, offline: more.offline }} />
