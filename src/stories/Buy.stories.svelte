<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import type { ComponentProps } from "svelte";
  import { loadBuyFlow, pageOf } from "../features/store/store.browser.ts";
  import { words as w } from "../lib/words/store/en.ts";
  import shot from "../../tests/support/sample-game/0.jpg";
  import BuyStage from "./BuyStage.svelte";

  const { Story } = defineMeta({ title: "Games/Buy" });
  type Flow = ComponentProps<Awaited<ReturnType<typeof loadBuyFlow>>>;
  type Row = Parameters<typeof pageOf>[0]["rows"][number];
  /** The extra as the store page hands it over, written by the server's own function. */
  const row = (more: Partial<Row> = {}) =>
    pageOf(
      {
        state: "open",
        step: "card",
        rows: [
          {
            id: "frog-island",
            code: "frog-island",
            kind: "keep",
            name: "Frog Island",
            says: "Twelve new levels on an island with its own music.",
            priceCents: 299,
            version: 1,
            picture: shot,
            lastDay: null,
            owned: false,
            over: false,
            paying: null,
            pressed: false,
            ...more,
          },
        ],
      },
      "Pixel Fern",
      w,
      "en",
    ).extras[0]!;
  // The longest name and words an extra may have.
  const long = row({
    name: "Thunderstorm Lighthouse Adventures Boxes",
    priceCents: 3999,
    picture: null,
    says: "Thirty stormy levels round the lighthouse, with a lantern to carry and a boat to steer. "
      .repeat(4)
      .slice(0, 300),
  });
  // It costs more now than when its payment was started.
  const started = row({ priceCents: 399, version: 2, paying: { version: 1, priceCents: 299 } });
  const game = { name: "Moss Runner", slug: "moss-runner", marks: ["gore" as const] };
  const refresh = async () => {},
    onclose = () => {},
    onplay = () => {};
</script>

{#snippet flow(more: Partial<Flow> = {})}
  {#await loadBuyFlow() then BuyFlow}<BuyFlow
      extra={row()}
      step="card"
      {game}
      {refresh}
      {onplay}
      {onclose}
      {...more}
    />{/await}
{/snippet}
<Story asChild name="choosing">{@render flow()}</Story>
<Story asChild name="choosing long">{@render flow({ extra: long })}</Story>
<Story asChild name="choosing opened by the game">
  {@render flow({
    opened: true,
    extra: row({ says: "A party hat for every frog in the pond, and a gold one for the king." }),
  })}
</Story>
<Story asChild name="choosing in a test">{@render flow({ test: true, step: "none" })}</Story>
<Story asChild name="choosing after a press">{@render flow({ extra: row({ pressed: true }) })}</Story>
<Story asChild name="choosing in a store that changes"><BuyStage first={row()} {game} /></Story>
<Story asChild name="filling">{@render flow({ from: "filling" })}</Story>
<Story asChild name="paying">{@render flow({ from: "paying" })}</Story>
<Story asChild name="declined">{@render flow({ from: "declined" })}</Story>
<Story asChild name="offline">{@render flow({ from: "offline" })}</Story>
<Story asChild name="unsure">{@render flow({ extra: started })}</Story>
<Story asChild name="askHelp">{@render flow({ from: "askHelp" })}</Story>
<Story asChild name="walletPick">{@render flow({ from: "walletPick" })}</Story>
<Story asChild name="walletWaiting">{@render flow({ from: "walletWaiting" })}</Story>
<Story asChild name="walletScan">{@render flow({ from: "walletScan" })}</Story>
<Story asChild name="walletNo">{@render flow({ from: "walletNo" })}</Story>
<Story asChild name="paid">{@render flow({ extra: row({ owned: true }) })}</Story>
<Story asChild name="gone">{@render flow({ extra: undefined })}</Story>
<Story asChild name="gone over a game">{@render flow({ extra: undefined, playing: true })}</Story>
<Story asChild name="gone after the game opened it">
  {@render flow({ extra: undefined, playing: true, opened: true })}
</Story>
<Story asChild name="paused after the game opened it">
  {@render flow({ step: "none", playing: true, opened: true })}
</Story>
<Story asChild name="unsure while buying is off">{@render flow({ step: "none", from: "unsure" })}</Story>
<Story asChild name="paid over a game">{@render flow({ extra: row({ owned: true }), playing: true })}</Story>
<Story asChild name="ask to sign in">{@render flow({ step: "sign-in" })}</Story>
<Story asChild name="ask to join over a game">{@render flow({ step: "join", playing: true })}</Story>
<Story asChild name="start the age check">{@render flow({ step: "age-check" })}</Story>
<Story asChild name="waiting for the age check">{@render flow({ step: "age-check", result: "waiting" })}</Story>
