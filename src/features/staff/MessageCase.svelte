<!-- A reported private message, with what staff adds to its case: what our AI found, and the press that locks words that could harm a
     child. Reference: Xbox Game Pass tiles and the staff.html decision card. -->
<script lang="ts">
  import type { ComponentProps } from "svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { HelpCase } from "../gethelp/gethelp.browser.ts";
  import AIFinding from "./AIFinding.svelte";
  import type { AiView } from "./finding.ts";
  import HarmLine from "./HarmLine.svelte";
  import { lockPost } from "./lock.ts";
  import LockButton from "./LockButton.svelte";
  import ReasonCard from "./ReasonCard.svelte";
  import RoomsButton from "./RoomsButton.svelte";
  import { harmOfPost, postAddress } from "./views.ts";

  type Case = ComponentProps<typeof HelpCase>;
  let {
    view,
    initial,
    onback,
  }: {
    view: Case["view"] & {
      ai: AiView | null;
      /** The person looking is the Owner. */ owner: boolean;
      /** Staff can lock a message. */ locks: boolean;
    };
    initial?: Case["initial"];
    onback?: () => void;
  } = $props();
  const { held: w } = pickStaffWords(getWords().locale),
    harm = $props.id();
  const press = () =>
    lockPost({ kind: "message", id: view.id, version: new Date(view.message.madeAt).toISOString() }, "reports");
  const done = $derived(
    view.owner ? { locked: w.lockedOwner, waits: w.lockWaitsOwner } : { locked: w.locked, waits: w.lockWaits },
  );
</script>

{#snippet button(state: "rest" | "busy" | "disabled", onclick: (event: MouseEvent) => void)}
  {#if view.locks}<LockButton {state} {onclick} />
  {:else}<HarmLine
      id={harm}
      owner={view.owner}
      beside="label"
      address={postAddress({ kind: "message", id: view.id })}
    />{/if}
{/snippet}
{#snippet card(yes: () => void, no: () => void)}
  <ReasonCard
    title={w.locking}
    lines={[w.post(view.by), w.lockPost, view.owner ? w.lockNextOwner : w.lockNext]}
    go={w.lockYes}
    onpick={yes}
    onclose={no}
  />
{/snippet}

<!-- Nothing of ours shows a message once it is down, so it is left as it is until the Owner has seen it, as with a name. -->
<HelpCase
  {view}
  {initial}
  {onback}
  lock={{
    press,
    button,
    card,
    done,
    warned: view.locks ? undefined : harm,
    stop: view.locks ? w.harm.post : harmOfPost(w.harm, view, "label"),
  }}
>
  {#snippet buttons()}<RoomsButton />{/snippet}
  {#snippet finding()}{#if view.ai}<AIFinding view={view.ai} would="does" />{/if}{/snippet}
</HelpCase>
