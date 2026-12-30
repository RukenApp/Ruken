<!-- A clip or a picture of a game on its case, with what our AI says of it and the press that locks one that could harm a child. The
     page itself opens the card that asks, as none can open from a column that is shut away. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick, untrack, type Snippet } from "svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { lockFile } from "./lock.ts";
  import LockButton from "./LockButton.svelte";
  import PressError from "./PressError.svelte";
  import type { MayLock } from "./rooms/child-safety.browser.ts";
  import type { LockAsk } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import type { Reason, Word } from "../looks/looks.browser.ts";

  type Phase = "rest" | "saving" | "locked" | "gone" | "limited" | "failed";
  let {
    file,
    about,
    ai,
    lock,
    locks,
    room,
    onlock,
    onlocked,
    sample,
    children,
  }: {
    file: string;
    /** What it is, for the card. */ about: string;
    /** What our AI says of it. */ ai?: Word | null;
    lock: MayLock;
    /** Staff can lock a file of a game. */ locks: boolean;
    room: "games" | "reports";
    onlock: (ask: LockAsk) => void;
    /** It is out of its game. */ onlocked?: () => void;
    /** For the catalogue. */ sample?: Phase;
    children: Snippet;
  } = $props();
  const words = pickStaffWords(getWords().locale),
    { held: w, finding } = words;
  const why: Record<Reason, string> = { ...words.reasons, ...w.reasons, other_game: finding.otherGame };
  const says = $derived.by(() => {
    if (!ai) return finding.off;
    if ("reason" in ai) return finding.file[ai.say](why[ai.reason]);
    return ai.say === "owner"
      ? locks
        ? finding.file.lock
        : finding.file.child
      : /\.(mp4|webm|mov)$/.test(file)
        ? finding.file.clip
        : finding.file.fine;
  });
  let phase = $state<Phase>(untrack(() => sample ?? "rest")),
    said = $state<HTMLElement>();
  let opener: HTMLElement | undefined;

  async function go() {
    phase = "saving";
    phase = await lockFile(file, room);
    if (phase === "locked" || phase === "gone") onlocked?.();
    await tick();
    giveFocus(said ?? opener);
  }
  async function back() {
    // The page behind the card is shut away until then.
    await tick();
    giveFocus(opener);
  }
  function ask({ currentTarget }: MouseEvent) {
    opener = currentTarget as HTMLElement;
    onlock({ about, go, back });
  }
</script>

<div data-lock-file data-state={phase}>
  {#if phase === "locked" || phase === "gone"}
    <small>{about}</small>
    <p role="status" tabindex="-1" bind:this={said}>
      {phase === "gone" ? words.childSafety.notInGame : lock === "owner" ? w.lockedOwner : w.locked}
    </p>
  {:else}
    {@render children()}
    {#if ai !== undefined}<small data-file-ai={ai?.say ?? "none"}>{says}</small>{/if}
    {#if lock && locks}
      {#if phase === "failed" || phase === "limited"}<PressError
          text={phase === "limited" ? words.shell.limited : words.failed}
        />{/if}
      <LockButton state={phase === "saving" ? "busy" : "rest"} onclick={ask} />
    {/if}
  {/if}
</div>

<style>
  div {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
  }
</style>
