<!-- Xbox Game Pass tile, staff.html #holdp. One post that is still up, what our AI found in it, and a person's call. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import AIFinding from "./AIFinding.svelte";
  import { leadOf } from "./finding.ts";
  import HarmLine from "./HarmLine.svelte";
  import type { FlaggedPost } from "./rooms/held.browser.ts";
  import { waited } from "./views.ts";

  type Phase = "rest" | "saving" | "failed" | "limited" | "left" | "down" | "gone";
  type Action = "leave-up" | "take-down";
  let { post, now, owner, sample, onask }: {
    post: FlaggedPost; now: number; owner: boolean; sample?: Phase;
    /** Asks why, on a card over the page. `first` is the reason it opens with. It answers with null when it was closed. */
    onask: (first: string, answer: (reason: string | null) => void) => void;
  } = $props();
  const stop = $props.id();
  const { locale } = getWords(), staff = pickStaffWords(locale), { held: w, shell } = staff;
  let phase = $state<Phase>(untrack(() => sample ?? "rest")), going = $state<Action>("leave-up");
  /** What was decided. The buttons that held the focus are gone, so it takes it. */
  let said = $state<HTMLElement>(), opener: HTMLElement | undefined;
  const over = $derived({ left: w.flags.left, down: w.flags.down, gone: w.gone }[phase as string]);
  const lead = $derived(leadOf(post.ai));
  const stateOf = (action: Action) => phase !== "saving" ? "rest" : going === action ? "busy" : "disabled";
  let pending: { body: string; key: string } | undefined;

  /** The same press sent again after a lost answer carries the same key, so it is one press. */
  async function decide(action: Action, reason: string | null) {
    if (phase === "saving") return;
    const order = { action, reason, version: post.version }, body = JSON.stringify(order);
    if (pending?.body !== body) pending = { body, key: crypto.randomUUID() };
    going = action;
    phase = "saving";
    try {
      const { ok, status } = await send("/api/staff/posts/" + post.kind + "/" + post.id, { method: "POST", id: pending.key, body: order },
        ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
      phase = ok ? action === "take-down" ? "down" : "left" : status === 404 || status === 409 ? "gone" : status === 429 ? "limited" : "failed";
    } catch { phase = "failed"; }
    await tick();
    giveFocus(said ?? opener);
  }
  function take({ currentTarget }: MouseEvent) {
    opener = currentTarget as HTMLElement;
    const saw = "saw" in post.ai ? post.ai.saw : "";
    onask(Object.hasOwn(staff.reasons, saw) ? saw : "", async reason => {
      if (reason !== null) return decide("take-down", reason);
      // The page behind the card is shut away until then.
      await tick();
      giveFocus(opener);
    });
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
        <HarmLine id={stop} {owner} />
        {#if phase === "failed" || phase === "limited"}<FieldError text={phase === "limited" ? shell.limited : staff.failed} />{/if}
        <Button wide aria-describedby={stop} variant={lead === "leave" ? "main" : "quiet"} state={stateOf("leave-up")} busyWord={shell.saving} onclick={event => { opener = event.currentTarget as HTMLElement; decide("leave-up", null); }}>{staff.leave}</Button>
        <Button wide aria-describedby={stop} variant={lead === "down" ? "main" : "quiet"} state={stateOf("take-down")} busyWord={shell.saving} onclick={take}>{staff.down}</Button>
      {/if}
    {/if}
  </Tile>
</article>

<style>
  article { display: grid; min-width: 0; overflow-wrap: anywhere; }
  [role="status"] { scroll-margin-block: calc(var(--top-row-height) + var(--space-2)) calc(var(--bar-height, 0rem) + var(--space-2)); }
  p { margin: 0; white-space: pre-wrap; }
  .words { font-size: var(--text-xl); }
  b { font-weight: var(--weight-strong); }
  [role="status"]:focus { outline: none; }
</style>
