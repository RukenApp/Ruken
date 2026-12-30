<!-- Linktree team invite, studio.html#joinstudio -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import Face from "../../../lib/ui/Face.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickStudiosWords } from "../../../lib/words/studios/index.ts";
  import { press, wrongOf } from "./press.ts";
  import type { Invitation } from "../../studios/studios.browser.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";
  import "./team.css";

  let {
    visit = (path: string) => location.assign(path),
    invitation,
  }: { visit?: (path: string) => void; /** Null once it was taken back. */ invitation: Invitation | null } = $props();
  const w = pickStudiosWords(getWords().locale),
    { join: j } = w;
  let asked = $state(untrack(() => invitation)),
    busy = $state<"yes" | "no">(),
    problem = $state(""),
    heading = $state<HTMLElement>();

  async function answer(says: "yes" | "no") {
    if (busy || !asked) return;
    busy = says;
    problem = "";
    const said = await press(`/${asked.id}`, { do: says });
    if (said.done) return visit(says === "yes" ? "/make" : "/inbox");
    // It was taken back while they looked at it.
    if (said.problem === "gone") asked = null;
    else problem = wrongOf(said.problem, w);
    busy = undefined;
    await giveLostFocus(() => heading);
  }
</script>

<RoomTop href="/inbox" label={j.inboxName} say={j.inbox} />
<section
  class="studio studios rk-solid"
  data-join-studio
  data-state={!asked ? "gone" : busy ? "busy" : problem ? "failed" : "ready"}
>
  {#if asked}
    {#if asked.people.length}<div class="faces" aria-hidden="true">
        {#each asked.people as person, i (i)}<Face name={person.name} src={person.photo ?? undefined} />{/each}
      </div>{/if}
    <h1 bind:this={heading} tabindex="-1">{j.title(asked.by, asked.studio)}</h1>
    <p>{j.as[asked.role]}</p>
    <p class="hint">{asked.young ? j.seenYoung : j.seen}</p>
    {#if problem}<FieldError text={problem} />{/if}
    <div class="group">
      <Button
        wide
        state={busy === "yes" ? "busy" : busy ? "disabled" : "rest"}
        busyWord={j.busy}
        onclick={() => answer("yes")}
      >
        {j.yes(asked.studio)}
      </Button>
      <Button
        wide
        variant="quiet"
        state={busy === "no" ? "busy" : busy ? "disabled" : "rest"}
        onclick={() => answer("no")}
      >
        {j.no}
      </Button>
    </div>
  {:else}
    <h1 bind:this={heading} tabindex="-1">{j.gone}</h1>
    <p class="hint">{j.goneLine}</p>
    <Button wide onclick={() => visit("/inbox")}>{j.inbox}</Button>
  {/if}
</section>

<style>
  section {
    justify-items: center;
    text-align: center;
  }
  .group {
    width: 100%;
  }
  /* A name too long for the button breaks. */
  .group:not(:lang(en)) :global(.button) {
    overflow-wrap: anywhere;
  }
  .faces {
    display: flex;
  }
  .faces :global(.face + .face) {
    margin-left: calc(-1 * var(--space-3));
  }
</style>
