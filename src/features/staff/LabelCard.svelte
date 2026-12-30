<!-- Xbox Game Pass tile, staff.html #holdp. A name, a line, an address, a link, a picture or a private message our AI asks about, and a person's call. One it hid says so. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "./send.ts";
  import AIFinding from "./AIFinding.svelte";
  import BlurredPicture from "./BlurredPicture.svelte";
  import { leadOf } from "./finding.ts";
  import HarmLine from "./HarmLine.svelte";
  import { lockPicture, lockPost } from "./lock.ts";
  import LockButton from "./LockButton.svelte";
  import PressError from "./PressError.svelte";
  import type { FlaggedLabel, OnPostAsk, PostAsk } from "./rooms/held.browser.ts";
  import { age, postAddress, waited } from "./views.ts";

  type Phase =
    "rest" | "saving" | "failed" | "limited" | "left" | "down" | "locked" | "waits" | "gone" | "kept" | "back" | "done";
  type Action = "leave-up" | "take-down" | "keep-hidden" | "put-back" | "seen";
  const OVER = {
    "leave-up": "left",
    "take-down": "down",
    "keep-hidden": "kept",
    "put-back": "back",
    seen: "done",
  } as const;
  let {
    label,
    now,
    owner,
    locks,
    sample,
    onask,
  }: {
    label: FlaggedLabel;
    now: number;
    /** The Owner looks, who reports it themselves. */ owner: boolean;
    /** Staff can lock a name, a line or a link. */ locks: boolean;
    sample?: Phase;
    onask: OnPostAsk;
  } = $props();
  const stop = $props.id();
  const { locale } = getWords(),
    staff = pickStaffWords(locale),
    { held: w, shell } = staff;
  let phase = $state<Phase>(untrack(() => sample ?? "rest")),
    going = $state<Action | "lock">("leave-up");
  /** The picture was opened, so a person can say that it is fine. */
  let seen = $state(false);
  /** What was decided. The buttons that held the focus are gone, so it takes it. */
  let said = $state<HTMLElement>(),
    opener: HTMLElement | undefined;
  const over = $derived(
    {
      left: w.flags.left,
      down: w.flags.down,
      kept: w.flags.kept,
      back: w.flags.backUp,
      done: w.flags.done,
      locked: owner ? w.lockedOwner : w.locked,
      waits: owner ? w.lockWaitsOwner : w.lockWaits,
      gone: w.gone,
    }[phase as string],
  );
  const title = $derived(
      label.kind === "photo" || label.kind === "banner" ? w[label.kind](label.words) : staff.queue.kinds[label.kind],
    ),
    lead = $derived(leadOf(label.ai));
  /** A picture always has its lock. An address has none at all: its card says what to do. */
  const lockable = $derived(locks || !!label.picture),
    warned = $derived(!lockable && label.kind !== "handle" ? stop : undefined);

  async function decide(action: Action, reason?: string) {
    if (phase === "saving") return;
    going = action;
    phase = "saving";
    try {
      const { status } = await send("/api/staff/held/" + label.id, { method: "POST", body: { do: action, reason } }, ((
        url,
        init,
      ) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
      phase =
        status === 204
          ? OVER[action]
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
    if (phase === "saving" || label.kind === "handle") return;
    going = "lock";
    phase = "saving";
    phase =
      label.kind === "photo" || label.kind === "banner"
        ? await lockPicture(label.thingId)
        : await lockPost({ kind: label.kind, id: label.thingId, version: label.version }, "held");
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
  const at = (action: Action) => (event: MouseEvent) => {
    opener = event.currentTarget as HTMLElement;
    decide(action);
  };
  function take(event: MouseEvent) {
    // A link and a picture come down for the reasons a check of one has, which call the first of these something else.
    const beside = label.picture ? "picture" : label.kind === "link" ? "link" : "label",
      checked = beside !== "label";
    const code = "saw" in label.ai ? label.ai.saw : "",
      saw = checked && code === "not_for_kids" ? "sexual" : code;
    ask(event, { why: Object.hasOwn(checked ? w.reasons : staff.reasons, saw) ? saw : "", beside }, reason =>
      decide("take-down", reason),
    );
  }
</script>

{#snippet press(action: Action, text: string, main: boolean, onclick: (event: MouseEvent) => void, off?: boolean)}
  <Button
    wide
    aria-describedby={warned}
    variant={main ? "main" : "quiet"}
    state={phase !== "saving" ? (off ? "disabled" : "rest") : going === action ? "busy" : "disabled"}
    busyWord={shell.saving}
    {onclick}
  >
    {text}
  </Button>
{/snippet}

<article data-flagged-label={label.id} data-state={phase}>
  <Tile {title}>
    {#if over}<p role="status" tabindex="-1" bind:this={said}>{over}</p>
    {:else}
      {#if label.picture}<BlurredPicture src={label.picture} {title} onseen={() => (seen = true)} />{:else}<p
          class="words"
        >
          {label.words}
        </p>{/if}
      {#if label.hidden}<small>{w.hiddenBy}</small>{/if}
      {#if "verdict" in label.ai}
        <AIFinding view={label.ai} would={label.hidden ? "does" : "looks"} reasons={w.reasons} flat />
        <small><time datetime={label.since}>{w.flags.looked(waited(label.since, now, locale))}</time></small>
      {:else}
        <p>{w.flags.notLooked}</p>
        <small><time datetime={label.since}>{staff.queue.waiting(age(label.since, now, locale))}</time></small>
      {/if}
      {#if label.kind === "handle"}<p>
          {w.flags.address}
        </p>{:else if label.kind === "message" || (label.kind === "link" && locks)}<p>{w.flags[label.kind]}</p>{/if}
      {#if label.account}<div><Row icon="you" title={staff.openAccount} href={label.account} /></div>{/if}
      {#if label.own}<p>{staff.own[label.own]}</p>
      {:else}
        {#if warned}<HarmLine
            id={warned}
            {owner}
            beside={label.kind === "link" ? "link" : label.hidden ? "hidden" : "label"}
            address={label.hidden || label.kind === "link"
              ? null
              : label.kind === "message"
                ? postAddress({ kind: label.kind, id: label.thingId })
                : label.account}
          />{/if}
        {#if phase === "failed" || phase === "limited"}<PressError
            text={phase === "limited" ? shell.limited : staff.failed}
          />{/if}
        {#if label.kind === "handle"}{@render press("seen", w.flags.seen, true, at("seen"))}
        {:else}
          {#if lockable}<LockButton
              state={phase !== "saving" ? "rest" : going === "lock" ? "busy" : "disabled"}
              onclick={event => ask(event, { lock: title, picture: !!label.picture }, lock)}
            />{/if}
          {#if label.hidden}
            {@render press("put-back", w.putBack, false, at("put-back"))}
            {@render press("keep-hidden", w.keepHidden, true, at("keep-hidden"))}
          {:else}
            {@render press("leave-up", staff.leave, lead === "leave", at("leave-up"), !!label.picture && !seen)}
            {@render press("take-down", staff.down, lead === "down", take)}
          {/if}
        {/if}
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
  [role="status"]:focus {
    outline: none;
  }
</style>
