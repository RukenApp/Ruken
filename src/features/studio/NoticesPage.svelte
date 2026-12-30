<!-- Xbox Game Pass notification preferences, studio.html#notify -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickNoticesWords } from "../../lib/words/notices/index.ts";
  import { isSoon, savePick, type NoticeChoices, type NoticeKind } from "../notices/notices.browser.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  type States = Partial<Record<NoticeKind, "saving" | "failed">>;
  let {
    choices,
    initial = {},
    visit = (path: string) => location.assign(path),
  }: { choices: NoticeChoices; initial?: States; visit?: (path: string) => void } = $props();
  const w = pickNoticesWords(getWords().locale);
  let on = $state(untrack(() => ({ ...choices.on })));
  let states = $state<States>(untrack(() => ({ ...initial })));
  const phase = $derived(
    !choices.email
      ? "none"
      : Object.values(states).includes("saving")
        ? "saving"
        : Object.values(states).includes("failed")
          ? "failed"
          : "ready",
  );

  // The switch keeps the focus while it saves, and more presses of it wait for the answer.
  async function change(kind: NoticeKind, to: boolean) {
    if (states[kind] === "saving") return;
    const before = on[kind];
    on[kind] = to;
    states[kind] = "saving";
    try {
      on[kind] = await savePick(kind, to);
      delete states[kind];
    } catch {
      on[kind] = before;
      states[kind] = "failed";
    }
  }
</script>

<RoomTop href="/studio" label={w.back} />
<section class="studio rk-solid" data-notices data-state={phase}>
  <div class="group">
    <h1>{w.title}</h1>
    {#if choices.email}<p class="hint">{w.line(choices.email)}</p>
      <a href={resolve("/settings/[section]", { section: "email" })}>{w.change}</a>
    {:else}<p class="hint">{w.none}</p>{/if}
  </div>
  {#if choices.email}
    <div class="panel">
      {#each choices.offered as kind (kind)}
        <div class="one" data-notice={kind} data-state={states[kind] ?? "ready"} aria-busy={states[kind] === "saving"}>
          <Switch
            title={w.kinds[kind]}
            line={!on[kind] ? w.off : isSoon(kind) ? w.soon : w.daily}
            bind:checked={() => on[kind], to => change(kind, to)}
          />
          {#if states[kind] === "saving"}<div class="busy"><Spinner /></div>{/if}
          {#if states[kind] === "failed"}<FieldError text={w.failed} />{/if}
        </div>
      {/each}
    </div>
  {:else}
    <Button wide onclick={() => visit("/settings/email")}>{w.add}</Button>
  {/if}
</section>

<style>
  .panel {
    padding-block: var(--space-2);
  }
  .one {
    position: relative;
  }
  .one + .one {
    border-top: var(--thin-line) solid var(--quiet-line);
  }
  .one :global(button) {
    padding-block: var(--space-4);
    border-radius: var(--radius-small);
  }
  .one[data-state="failed"] {
    padding-bottom: var(--space-4);
  }
  .busy {
    display: flex;
    position: absolute;
    inset-inline-end: calc(var(--target) + var(--space-2));
    top: 50%;
    transform: translateY(-50%);
    pointer-events: none;
  }
  .one[data-state="saving"] :global(.track) {
    margin-left: calc(var(--icon-small) + var(--space-2));
  }
</style>
