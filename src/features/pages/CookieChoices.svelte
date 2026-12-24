<!-- The Cookies page's choices (spec slice 1, criteria 9 and 11; site.html #cookiep and #cookiep.saved): what always
     stays on, then the owner's two switches. A switch saves at once through the Command machine: it writes the consent
     record, reads it back to be sure, and says Saved; when the browser keeps no cookies it goes back and says it didn't
     save. Turning one on starts its service now; turning one off stops it at once. -->
<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { page } from "$app/state";
  import Switch from "../../lib/ui/Switch.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { pickLegalWords } from "../../lib/words/legal/index.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { startCommand, type CommandState } from "../../lib/machines/command.ts";
  import { consentCookie, consentValue, readConsent, type Choices } from "../shell/consent.ts";
  import { getServices } from "../shell/services.ts";
  import { startTelemetry, type Telemetry } from "../shell/telemetry.ts";

  const words = pickLegalWords(getWords().locale);
  const tell = getServices();

  let { start }: { start: Choices } = $props();

  // The switches as drawn, and the choices last saved, which a failed save goes back to.
  // svelte-ignore state_referenced_locally
  let shown = $state<Choices>({ ...start });
  // svelte-ignore state_referenced_locally
  let saved: Choices = { ...start };
  let which = $state<keyof Choices | null>(null);
  let now = $state<CommandState>("idle");

  onMount(() => {
    saved = readConsent(undefined, document.cookie);
    shown = { ...saved };
  });

  function write(): boolean {
    // Only the switch that was pressed is answered. A yes to the other one that the cookie card still has to ask about stays that.
    const before = which === "errors" ? readConsent(undefined, document.cookie) : undefined;
    document.cookie = consentCookie(consentValue(shown, new Date(), before), location.protocol === "https:");
    const back = readConsent(undefined, document.cookie);
    return back.errors === shown.errors && back.analytics === shown.analytics;
  }

  const save = startCommand(async () => write());
  const stop = save.machine.subscribe((state) => {
    now = state;
    if (state === "done") {
      saved = { ...shown };
      startTelemetry(saved, page.data.telemetry as Telemetry, tell);
    }
    if (state === "failed") shown = { ...saved };
  });
  onDestroy(() => {
    stop();
    save.leave();
  });

  function change(key: keyof Choices, on: boolean): void {
    // One save at a time: a second switch pressed while the first saves goes back (it lasts a moment).
    if (now === "sending") {
      shown = { ...shown };
      return;
    }
    shown = { ...shown, [key]: on };
    which = key;
    if (now === "done") save.machine.send("settle");
    if (now === "failed") save.retry();
    else save.tap();
  }

  const stateOf = (key: keyof Choices) => (which !== key ? "rest" : now === "sending" ? "saving" : now === "failed" ? "failed" : "rest");
</script>

<div class="choices" role="group" aria-label={words.cookiePage.choices.title} data-state={now}>
  <div class="always">
    <span class="words"><b>{words.cookiePage.working.title}</b><small>{words.cookiePage.working.line}</small></span>
    <span class="on">{words.cookiePage.working.always}</span>
  </div>
  <Switch
    checked={shown.errors}
    title={words.cookiePage.breaks.title}
    line={words.cookiePage.breaks.line}
    state={stateOf("errors")}
    onchange={(on) => change("errors", on)}
  />
  <Switch
    checked={shown.analytics}
    title={words.cookiePage.likes.title}
    line={words.cookiePage.likes.line}
    state={stateOf("analytics")}
    onchange={(on) => change("analytics", on)}
  />
</div>
{#if now === "done"}
  {#key shown}<Toast message={words.cookiePage.saved} ongone={() => save.machine.can("settle") && save.machine.send("settle")} />{/key}
{/if}

<style>
  .choices { display: grid; padding: var(--space-1) var(--space-5); border-radius: var(--radius-card); background: var(--felt-raised); }
  .choices > :global(* + *) { border-top: var(--line) solid var(--quiet-line); }
  .always { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); min-height: var(--target-big); padding: var(--space-2) 0; }
  .words { flex: 1 1 7rem; display: grid; gap: var(--space-1); font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text); }
  small { font-weight: var(--weight-text); color: var(--sage); }
  .on { flex: none; font: var(--weight-strong) var(--text-sm) / 1 var(--font-text); color: var(--sage); }
  @media (max-width: 15rem) {
    .choices { padding-inline: var(--space-3); }
  }
</style>
