<!-- Xbox Game Pass tile, staff.html #holdp. One post that is still up, what our AI found in it, and a person's call. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "./send.ts";
  import AIFinding from "./AIFinding.svelte";
  import { leadOf } from "./finding.ts";
  import HarmLine from "./HarmLine.svelte";
  import { lockPost } from "./lock.ts";
  import LockButton from "./LockButton.svelte";
  import PressError from "./PressError.svelte";
  import type { FlaggedPost, OnPostAsk, PostAsk } from "./rooms/held.browser.ts";
  import { postAddress, waited } from "./views.ts";

  type Phase = "rest" | "saving" | "failed" | "limited" | "left" | "down" | "locked" | "waits" | "gone";
  type Action = "leave-up" | "take-down";
  let {
    post,
    now,
    owner,
    locks,
    sample,
    onask,
  }: {
    post: FlaggedPost;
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
    going = $state<Action | "lock">("leave-up");
  /** What was decided. The buttons that held the focus are gone, so it takes it. */
  let said = $state<HTMLElement>(),
    opener: HTMLElement | undefined;
  const over = $derived(
    {
      left: w.flags.left,
      down: w.flags.down,
      locked: owner ? w.lockedOwner : w.locked,
      waits: owner ? w.lockWaitsOwner : w.lockWaits,
      gone: w.gone,
    }[phase as string],
  );
  const lead = $derived(leadOf(post.ai));
  /** With no words there is nothing that could harm a child. */
  const says = $derived(!!(post.words || post.title)),
    warned = $derived(says && !locks ? stop : undefined);
  const stateOf = (action: typeof going) => (phase !== "saving" ? "rest" : going === action ? "busy" : "disabled");
  let pending: { body: string; key: string } | undefined;

  /** The same press sent again after a lost answer carries the same key, so it is one press. */
  async function decide(action: Action, reason: string | null) {
    if (phase === "saving") return;
    const order = { action, reason, version: post.version },
      body = JSON.stringify(order);
    if (pending?.body !== body) pending = { body, key: crypto.randomUUID() };
    going = action;
    phase = "saving";
    try {
      const { ok, status } = await send(
        "/api/staff/posts/" + post.kind + "/" + post.id,
        { method: "POST", id: pending.key, body: order },
        ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch,
      );
      phase = ok
        ? action === "take-down"
          ? "down"
          : "left"
        : status === 404 || status === 409
          ? "gone"
          : status === 429
            ? "limited"
            : "failed";
    } catch {
      phase = "failed";
    }
    await tick();
    giveFocus(said ?? opener);
  }
  async function lock() {
    if (phase === "saving") return;
    going = "lock";
    phase = "saving";
    phase = await lockPost(post, "held");
    await tick();
    giveFocus(said ?? opener);
  }
  function ask({ currentTarget }: MouseEvent, about: PostAsk, go: (reason: string) => void) {
    opener = currentTarget as HTMLElement;
    onask(about, async reason => {
      if (reason !== null) return go(reason);
      // The page behind the card is shut away until then.
      await tick();
      giveFocus(opener);
    });
  }
  function take(event: MouseEvent) {
    const saw = "saw" in post.ai ? post.ai.saw : "";
    ask(event, { why: Object.hasOwn(staff.reasons, saw) ? saw : "" }, reason => decide("take-down", reason));
  }
</script>

<article data-flagged-post={post.id} data-state={phase}>
  <Tile title={w.post(post.name)}>
    <b>{staff.queue.kinds[post.kind]} · {post.game}</b>
    {#if post.title}<b>{post.title}</b>{/if}
    {#if over}<p role="status" tabindex="-1" bind:this={said}>{over}</p>
    {:else}
      {#if post.words}<p class="words">{post.words}</p>{/if}
      {#if post.to}<small>{w.flags.to(post.to)}</small>{/if}
      <AIFinding view={post.ai} would="looks" reasons={w.reasons} flat />
      <small><time datetime={post.since}>{w.flags.looked(waited(post.since, now, locale))}</time></small>
      {#if post.own}<p>{staff.own[post.own]}</p>
      {:else}
        {#if warned}<HarmLine id={warned} {owner} beside="post" address={postAddress(post)} />{/if}
        {#if phase === "failed" || phase === "limited"}<PressError
            text={phase === "limited" ? shell.limited : staff.failed}
          />{/if}
        {#if says && locks}<LockButton
            state={stateOf("lock")}
            onclick={event => ask(event, { lock: w.post(post.name) }, lock)}
          />{/if}
        <Button
          wide
          aria-describedby={warned}
          variant={lead === "leave" ? "main" : "quiet"}
          state={stateOf("leave-up")}
          busyWord={shell.saving}
          onclick={event => {
            opener = event.currentTarget as HTMLElement;
            decide("leave-up", null);
          }}
        >
          {staff.leave}
        </Button>
        <Button
          wide
          aria-describedby={warned}
          variant={lead === "down" ? "main" : "quiet"}
          state={stateOf("take-down")}
          busyWord={shell.saving}
          onclick={take}
        >
          {staff.down}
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
