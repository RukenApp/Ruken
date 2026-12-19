<!-- Instagram Reels. Use the same screen, credit, pager and glass as the player. -->
<script lang="ts">
  import { setContext } from "svelte";
  import { FRAME, type FrameContext } from "../features/shell/connection.ts";
  import { FeedScreen, loadTasteCard } from "../features/feed/feed.browser.ts";
  import Toast from "../lib/ui/Toast.svelte";
  import { pickActionWords } from "../lib/words/actions/index.ts";
  import wide from "./clips/wide.mp4";
  import tall from "./clips/tall.mp4";

  let { view }: { view: "followed" | "empty" | "end" | "out" | "unfollowed" | "soon" | "wished" | "tapped" |
    "nosave" | "taste" | "less" | "report" | "thanks" } = $props();
  const noop = () => {};
  setContext<FrameContext>(FRAME, { now: "on", back: noop, retry: noop, capture: noop });
  const w = pickActionWords();
  const source = (url: string) => ({ poster: "", files: [{ size: 360, url }] });
  const followed = $derived(["followed", "empty", "end", "out", "unfollowed"].includes(view));
  const on = $derived(view === "tapped" || view === "nosave");
  const game = $derived({
    id: "orbit", key: "orbit", slug: "orbit", name: "Orbit", oneLine: "Hop from moon to moon.",
    wide: source(wide), upright: source(tall),
    maker: { name: "Pixel Fern", handle: "pixel", listed: true, mine: false, following: on || view === "followed", photo: null },
    marks: { likes: 1200, saves: 318, reposts: 96, liked: on, saved: view === "tapped", reposted: on },
    friends: { faces: on ? [{ name: "Fern", photo: null }] : [], more: 0 },
    soon: view === "soon" || view === "wished" ? true as const : undefined, wishlisted: view === "wished",
  });
  const clips = $derived(["empty", "end", "out"].includes(view) ? [] :
    // Walking the controls on a pad also steps through the pager.
    Array.from({ length: 20 }, (_, i) => ({
      ...game, id: "orbit-" + i, key: "orbit-" + i, slug: "orbit-" + i,
    })));
  const modal = $derived(["taste", "less", "report", "thanks"].includes(view));
</script>

<div inert={modal}>
<FeedScreen tab={followed ? "followed" : "fresh"} data={{
  signedIn: view !== "out", following: view === "empty" ? 0 : 1,
  first: { clips, next: null }, tabWords: w.followed,
}} />
</div>
{#if view === "taste" || view === "less" || view === "report" || view === "thanks"}
  {#await loadTasteCard() then card}
  <card.default {game} onclose={noop} onhide={noop} preview={view === "report" || view === "thanks" ? view : [
    { kind: "game", label: "This game", direction: view === "less" ? "less" : "more" },
    { kind: "maker", label: "The maker", direction: "none" },
    { kind: "genre", label: "Jumping games", direction: "none" },
    { kind: "mood", label: "Bright and happy", direction: "none" },
  ]} />
  {/await}
{:else if view === "nosave"}
  <Toast stays kind="failed" place="top" message={w.failed} />
{:else if view === "unfollowed"}
  <Toast stays kind="undo" place="top" message={w.unfollowed(game.maker.name)} />
{:else if view === "wished"}
  <Toast stays place="top" message={w.wishlist(game.name)} />
{/if}
