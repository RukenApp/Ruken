<!-- Xbox Game Pass tile, staff.html #holdp. One post our AI hid, what it found, and a person's call. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "./send.ts";
  import AIFinding from "./AIFinding.svelte";
  import HarmLine from "./HarmLine.svelte";
  import { lockPost } from "./lock.ts";
  import LockButton from "./LockButton.svelte";
  import PressError from "./PressError.svelte";
  import type { HiddenPost, OnPostAsk } from "./rooms/held.browser.ts";
  import { waited } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Phase = "rest" | "saving" | "failed" | "limited" | "kept" | "back" | "locked" | "waits" | "gone";
  let {
    post,
    now,
    owner,
    locks,
    sample,
    onask,
  }: {
    post: HiddenPost;
    now: number;
    /** The Owner looks, who reports it themselves. */ owner: boolean;
    /** Staff can lock a post. */ locks: boolean;
    sample?: Phase;
    onask: OnPostAsk;
  } = $props();
  const stop = $props.id();
  const { locale } = getWords(),
    staff = pickStaffWords(locale),
    { held: w, shell } = staff;
  let phase = $state<Phase>(untrack(() => sample ?? "rest")),
    going = $state<"keep-hidden" | "put-back" | "lock">("keep-hidden");
  /** What was decided. The buttons that held the focus are gone, so it takes it. */
  let said = $state<HTMLElement>(),
    opener: HTMLElement | undefined;
  const over = $derived(
    {
      kept: post.reported ? w.hidden : w.hiddenAlone,
      back: w.putBackDone,
      locked: owner ? w.lockedOwner : w.locked,
      waits: owner ? w.lockWaitsOwner : w.lockWaits,
      gone: w.gone,
    }[phase as string],
  );
  /** With no words there is nothing that could harm a child. */
  const says = $derived(!!(post.words || post.title)),
    warned = $derived(says && !locks ? stop : undefined);
  const stateOf = (go: typeof going) => (phase !== "saving" ? "rest" : going === go ? "busy" : "disabled");

  async function decide(go: "keep-hidden" | "put-back") {
    if (phase === "saving") return;
    going = go;
    phase = "saving";
    try {
      const { status } = await send("/api/staff/held/" + post.id, { method: "POST", body: { do: go } }, ((url, init) =>
        fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
      phase =
        status === 204
          ? go === "put-back"
            ? "back"
            : "kept"
          : status === 409
            ? "gone"
            : status === 429
              ? "limited"
              : "failed";
    } catch {
      phase = "failed";
    }
    await tick();
    giveFocus(said);
  }
  async function lock() {
    if (phase === "saving") return;
    going = "lock";
    phase = "saving";
    phase = await lockPost({ ...post, id: post.postId }, "held");
    await tick();
    giveFocus(said ?? opener);
  }
  function askLock({ currentTarget }: MouseEvent) {
    opener = currentTarget as HTMLElement;
    onask({ lock: w.post(post.name) }, async yes => {
      if (yes !== null) return lock();
      // The page behind the card is shut away until then.
      await tick();
      giveFocus(opener);
    });
  }
</script>

<article data-hidden-post={post.id} data-state={phase}>
  <Tile title={w.post(post.name)}>
    <b>{staff.queue.kinds[post.kind]} · {post.game}</b>
    {#if post.title}<b>{post.title}</b>{/if}
    {#if over}<p role="status" tabindex="-1" bind:this={said}>{over}</p>
    {:else}
      {#if post.words}<p class="words">{post.words}</p>{/if}
      <small>{w.hiddenBy} · <time datetime={post.since}>{waited(post.since, now, locale)}</time></small>
      {#if post.ai}<AIFinding view={post.ai} would="does" flat />{/if}
      {#if post.own}<p>{staff.own[post.own]}</p>
      {:else}
        {#if warned}<HarmLine id={warned} {owner} beside="hidden" />{/if}
        {#if phase === "failed" || phase === "limited"}<PressError
            text={phase === "limited" ? shell.limited : staff.failed}
          />{/if}
        {#if says && locks}<LockButton state={stateOf("lock")} onclick={askLock} />{/if}
        <Button
          wide
          aria-describedby={warned}
          variant="quiet"
          state={stateOf("put-back")}
          busyWord={shell.saving}
          onclick={() => decide("put-back")}
        >
          {w.putBack}
        </Button>
        <Button
          wide
          aria-describedby={warned}
          state={stateOf("keep-hidden")}
          busyWord={shell.saving}
          onclick={() => decide("keep-hidden")}
        >
          {w.keepHidden}
        </Button>
      {/if}
    {/if}
  </Tile>
</article>

<style>
  article {
    display: grid;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  [role="status"] {
    scroll-margin-block: calc(var(--top-row-height) + var(--space-2)) calc(var(--bar-height, 0rem) + var(--space-2));
  }
  p {
    margin: 0;
    white-space: pre-wrap;
  }
  .words {
    font-size: var(--text-xl);
  }
  b {
    font-weight: var(--weight-strong);
  }
  [role="status"]:focus {
    outline: none;
  }
</style>
