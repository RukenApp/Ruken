<!-- A reported private message, with what staff adds to its case: what our AI found, and the press that locks words that could harm a
     child. Reference: Xbox Game Pass tiles and the staff.html decision card. -->
<script lang="ts">
  import type { ComponentProps } from "svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { HelpCase } from "../gethelp/gethelp.browser.ts";
  import AIFinding from "./AIFinding.svelte";
  import { lockPost } from "./lock.ts";
  import LockButton from "./LockButton.svelte";
  import { caseAddress, locksHere, tellLine } from "./locks.ts";
  import ReasonCard from "./ReasonCard.svelte";
  import RoomsButton from "./RoomsButton.svelte";
  import type { AiView } from "./views.ts";

  type Case = ComponentProps<typeof HelpCase>;
  let { view, initial, onback }: { view: Case["view"] & { ai: AiView | null; /** The person looking is the Owner. */ owner: boolean }; initial?: Case["initial"]; onback?: () => void } = $props();
  const { held: w } = pickStaffWords(getWords().locale), locks = locksHere();
  const press = () => lockPost({ kind: "message", id: view.id, version: new Date(view.message.madeAt).toISOString() }, "reports");
</script>

{#snippet button(state: "rest" | "busy" | "disabled", onclick: (event: MouseEvent) => void)}<LockButton address={caseAddress("message", view.id)} {state} {onclick} />{/snippet}
{#snippet card(yes: () => void, no: () => void)}
  <ReasonCard title={w.locking} lines={[w.post(view.by), w.lockPost, view.owner ? w.lockNextOwner : w.lockNext]} go={w.lockYes} onpick={yes} onclose={no} />
{/snippet}

<HelpCase {view} {initial} {onback} lock={{ press, button, card, stop: locks.open ? w.harm.post : tellLine(w, locks), done: view.owner ? w.lockedOwner : w.locked }}>
  {#snippet buttons()}<RoomsButton />{/snippet}
  {#snippet finding()}{#if view.ai}<AIFinding view={view.ai} would="does" />{/if}{/snippet}
</HelpCase>
