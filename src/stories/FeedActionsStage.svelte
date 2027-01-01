<!-- Instagram Reels. Use the same screen, credit, pager and glass as the player. -->
<script lang="ts">
  import { setContext } from "svelte";
  import { FRAME, type FrameContext } from "../features/shell/connection.ts";
  import { FeedScreen, loadTasteCard } from "../features/feed/feed.browser.ts";
  import Toast from "../lib/ui/Toast.svelte";
  import { pickSendWords } from "../lib/words/sends/index.ts";
  import { pickActionWords } from "../lib/words/actions/index.ts";
  import wide from "./clips/wide.mp4";
  import tall from "./clips/ladder/tall/240.mp4";

  let {
    view,
  }: {
    view:
      | "inbox"
      | "turn"
      | "turn-empty"
      | "turn-out"
      | "turn-taste"
      | "turn-removed"
      | "turn-removing"
      | "turn-failed"
      | "dot"
      | "followed"
      | "empty"
      | "end"
      | "out"
      | "unfollowed"
      | "soon"
      | "wished"
      | "tapped"
      | "nosave"
      | "taste"
      | "less"
      | "report"
      | "thanks";
  } = $props();
  const noop = () => {};
  setContext<FrameContext>(FRAME, {
    now: "on",
    back: noop,
    retry: noop,
    language: noop,
    onTheWay: noop,
    lost: noop,
    capture: noop,
  });
  const w = pickActionWords();
  const source = (url: string) => ({ poster: "", files: [{ size: 360, url }] });
  const turn = $derived(view.startsWith("turn"));
  const tabWords = pickSendWords().yourTurn;
  const followed = $derived(["followed", "empty", "end", "out", "unfollowed"].includes(view));
  const on = $derived(view === "tapped" || view === "nosave");
  const game = $derived({
    id: "orbit",
    key: "orbit",
    slug: "orbit",
    name: "Orbit",
    oneLine: "Hop from moon to moon.",
    wide: source(wide),
    upright: source(tall),
    maker: {
      name: "Pixel Fern",
      handle: "pixel",
      listed: true,
      mine: false,
      following: on || view === "followed",
      photo: null,
    },
    marks: { likes: 1200, saves: 318, reposts: 96, liked: on, saved: view === "tapped", reposted: on },
    senders: turn
      ? [
          { name: "Rosa", photo: null },
          { name: "Kai", photo: null },
        ]
      : undefined,
    friends: { faces: on ? [{ name: "Fern", photo: null }] : [], more: 0 },
    soon: view === "soon" || view === "wished" ? (true as const) : undefined,
    wishlisted: view === "wished",
  });
  const clips = $derived(
    ["empty", "end", "out", "turn-empty", "turn-out"].includes(view)
      ? []
      : // The pad walk presses Down at every stop, including Gamepad help and Undo.
        // Leave room after removal so the end panel cannot take focus mid-walk.
        Array.from({ length: 24 }, (_, i) => ({
          ...game,
          id: "orbit-" + i,
          key: "orbit-" + i,
          slug: "orbit-" + i,
        })),
  );
  const preview = $derived(
    view === "turn-removed"
      ? {
          phase: "removed" as const,
          removed: [clips[0]!.slug],
          notice: { kind: "undo" as const, message: tabWords.removed },
        }
      : view === "turn-failed"
        ? {
            phase: "remove-failed" as const,
            removed: [],
            notice: { kind: "failed" as const, message: w.failed },
          }
        : view === "turn-removing"
          ? { phase: "removing" as const, removed: [] }
          : undefined,
  );
  const modal = $derived(["turn-taste", "taste", "less", "report", "thanks"].includes(view));
</script>

<div inert={modal}>
  <FeedScreen
    {preview}
    tab={turn ? "your-turn" : followed ? "followed" : "fresh"}
    data={{
      inboxNew: view === "inbox" ? 3 : 0,
      signedIn: view !== "out" && view !== "turn-out",
      following: view === "empty" ? 0 : 1,
      unseenLabel: tabWords.unseenLabel,
      first: { clips, next: null, unseen: view === "dot" },
      tabWords: turn ? tabWords : w.followed,
    }}
  />
</div>
{#if view === "turn-taste" || view === "taste" || view === "less" || view === "report" || view === "thanks"}
  {#await loadTasteCard() then card}
    <card.default
      removeLabel={turn ? tabWords.removeLabel : undefined}
      {game}
      onclose={noop}
      onhide={noop}
      preview={view === "report" || view === "thanks"
        ? view
        : [
            { kind: "game", label: "This game", direction: view === "less" ? "less" : "more" },
            { kind: "maker", label: "The maker", direction: "none" },
            { kind: "genre", label: "Jumping games", direction: "none" },
            { kind: "mood", label: "Bright and happy", direction: "none" },
          ]}
    />
  {/await}
{:else if view === "nosave"}
  <Toast stays kind="failed" place="top" message={w.failed} />
{:else if view === "unfollowed"}
  <Toast stays kind="undo" place="top" message={w.unfollowed(game.maker.name)} />
{:else if view === "wished"}
  <Toast stays place="top" message={w.wishlist(game.name)} />
{/if}
