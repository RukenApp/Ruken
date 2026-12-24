<!-- Xbox Game Pass tile, staff.html #holdp. One post our AI hid, what it found, and a person's call. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import AIFinding from "./AIFinding.svelte";
  import HarmLine from "./HarmLine.svelte";
  import type { HiddenPost } from "./rooms/held.browser.ts";
  import { waited } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Phase = "rest" | "saving" | "failed" | "limited" | "kept" | "back" | "gone";
  let { post, now, owner, sample }: { post: HiddenPost; now: number; owner: boolean; sample?: Phase } = $props();
  const stop = $props.id();
  const { locale } = getWords(), staff = pickStaffWords(locale), { held: w, shell } = staff;
  let phase = $state<Phase>(untrack(() => sample ?? "rest")), going = $state<"keep-hidden" | "put-back">("keep-hidden");
  /** What was decided. The buttons that held the focus are gone, so it takes it. */
  let said = $state<HTMLElement>();
  const over = $derived({ kept: w.hidden, back: w.putBackDone, gone: w.gone }[phase as string]);
  const stateOf = (go: typeof going) => phase !== "saving" ? "rest" : going === go ? "busy" : "disabled";

  async function decide(go: typeof going) {
    if (phase === "saving") return;
    going = go;
    phase = "saving";
    try {
      const { status } = await send("/api/staff/held/" + post.id, { method: "POST", body: { do: go } },
        ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
      phase = status === 204 ? go === "put-back" ? "back" : "kept" : status === 409 ? "gone" : status === 429 ? "limited" : "failed";
    } catch { phase = "failed"; }
    await tick();
    giveFocus(said);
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
        <HarmLine id={stop} {owner} hidden />
        {#if phase === "failed" || phase === "limited"}<FieldError text={phase === "limited" ? shell.limited : staff.failed} />{/if}
        <Button wide aria-describedby={stop} variant="quiet" state={stateOf("put-back")} busyWord={shell.saving} onclick={() => decide("put-back")}>{w.putBack}</Button>
        <Button wide aria-describedby={stop} state={stateOf("keep-hidden")} busyWord={shell.saving} onclick={() => decide("keep-hidden")}>{w.keepHidden}</Button>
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
