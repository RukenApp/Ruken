<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { PlaytestNotes, PlaytestersRoom, type Room } from "../features/playtest/playtest.browser.ts";
  import TryCard from "../features/playtest/TryCard.svelte";
  import Stage from "./Stage.svelte";
  const { Story } = defineMeta({ title: "Playtests" });
  const game = { maker: "Pixel Fern", name: "Moss Runner", slug: "moss-runner", signedIn: true };
  const empty: Room = { slug: game.slug, name: game.name, asking: false, waiting: [], playing: [] };
  const ava = { name: "Ava", id: "a", photo: null, at: "2026-11-26T12:00Z" };
  const ready = { ...empty, asking: true, waiting: [{ ...ava, name: "Sam", id: "b" }, { ...ava, name: "Jo", id: "c" }], playing: [ava] };
  const friends = [
    { handle: "sam", name: "Sam", photoKey: null, invited: false },
    { handle: "ava", name: "Ava", photoKey: null, invited: true },
  ];
  const ask = { badge: true, action: "ask" } as const;
  const card = { game: "Moss Runner", maker: "Pixel Fern", asks: true, onask: () => {}, onclose: () => {} };
  // The longest name a game may have.
  const long = "Thunderstorm Lighthouse Adventures and the Boxes of Midnight!";
  const asked = { badge: true, action: "asked" } as const;
  const picked = { badge: false, action: "play" } as const;
</script>
<Story asChild name="PlaytestNotes none" tags={["display"]}><Stage column><PlaytestNotes {game} soon look={{ badge: false, action: "none" }} /></Stage></Story>
<Story asChild name="PlaytestNotes can-ask"><Stage column><PlaytestNotes {game} soon look={ask} /></Stage></Story>
<Story asChild name="PlaytestNotes asking" tags={["display"]}><Stage column><PlaytestNotes {game} soon pending look={ask} /></Stage></Story>
<Story asChild name="PlaytestNotes asked"><Stage column><PlaytestNotes {game} soon look={asked} /></Stage></Story>
<Story asChild name="PlaytestNotes picked"><Stage column><PlaytestNotes {game} soon look={picked} /></Stage></Story>
<Story asChild name="PlaytestNotes picked after release"><Stage column><PlaytestNotes {game} soon={false} look={picked} /></Stage></Story>
<Story asChild name="PlaytestNotes declined" tags={["display"]}><Stage column><PlaytestNotes {game} soon look={{ badge: true, action: "declined" }} /></Stage></Story>
<Story asChild name="PlaytestNotes left"><Stage column><PlaytestNotes {game} soon left look={ask} /></Stage></Story>
<Story asChild name="PlaytestNotes withdraw"><Stage column><PlaytestNotes {game} soon confirm look={asked} /></Stage></Story>
<Story asChild name="PlaytestNotes leave card"><Stage column><PlaytestNotes {game} soon confirm look={picked} /></Stage></Story>
<Story asChild name="PlaytestersRoom empty"><PlaytestersRoom initial={empty} onback={() => {}} /></Story>
<Story asChild name="PlaytestersRoom ready"><PlaytestersRoom initial={ready} onback={() => {}} /></Story>
<Story asChild name="PlaytestersRoom invitepl"><PlaytestersRoom initial={ready} {friends} inviteToken={"a".repeat(22)} /></Story>
<Story asChild name="PlaytestersRoom stopq"><PlaytestersRoom initial={ready} stop={ava} /></Story>
<Story asChild name="PlaytestersRoom invitepl failed"><PlaytestersRoom initial={ready} {friends} inviteToken={"a".repeat(22)} inviteFailed /></Story>
<Story asChild name="TryCard"><TryCard {...card} /></Story>
<Story asChild name="TryCard asking"><TryCard {...card} pending /></Story>
<Story asChild name="TryCard failed"><TryCard {...card} failed /></Story>
<Story asChild name="TryCard not asking, long"><TryCard {...card} game={long} asks={false} /></Story>
