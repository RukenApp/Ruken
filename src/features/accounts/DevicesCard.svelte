<!-- Linktree Settings, with the terminal computers below browser sessions. -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickSettingsWords } from "../../lib/words/settings/index.ts";
  import { change, type Devices } from "./settings.ts";

  let {
    devices,
    onback,
    onclose,
    onlanguage,
  }: {
    devices: Devices;
    onback: () => void;
    onclose: () => void;
    onlanguage: () => void;
  } = $props();
  const words = getWords();
  const w = pickSettingsWords(words.locale);
  // In the time where they are: a time read as somebody else's clock makes their own sign-in look like a stranger's.
  const date = new Intl.DateTimeFormat(words.locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  function timestamp(at: Date) {
    const parts = Object.fromEntries(date.formatToParts(at).map(({ type, value }) => [type, value]));
    return w.timestamp(parts.month!, parts.day!, parts.year!, parts.hour!, parts.minute!, parts.dayPeriod ?? "");
  }
  let list = $state(untrack(() => ({ sessions: devices.sessions, computers: devices.computers })));
  let busy = $state(false);
  let failed = $state(false);
  let message = $state("");
  let editing = $state("");
  let name = $state("");
  async function run(step: "others" | "revoke" | "remove" | "rename", id = "") {
    if (busy) return;
    busy = true;
    failed = false;
    message = "";
    try {
      if ((await change(step, { id, name })).outcome !== "saved") {
        failed = true;
        return;
      }
      if (step === "others" || step === "revoke") {
        list.sessions = list.sessions.filter(s => (step === "others" ? s.current : s.id !== id));
        message = step === "others" ? w.out : w.signedOut;
      } else if (step === "remove") {
        list.computers = list.computers.filter(c => c.id !== id);
        message = w.removed;
      } else {
        list.computers = list.computers.map(c => (c.id === id ? { ...c, name: name.trim() } : c));
        message = w.renamed;
      }
      editing = "";
    } catch {
      failed = true;
    } finally {
      busy = false;
    }
  }
</script>

<Card open lightFields look="solid" title={w.devices} {onback} {onclose} {onlanguage}>
  <div data-state={busy ? "saving" : failed ? "failed" : message ? "saved" : "rest"}>
    {#each list.sessions as session (session.id)}
      {@const when = timestamp(session.when) + " · " + (session.place || w.unknown)}
      <div class="device">
        <Row title={w.device[session.device]} line={when} />
        {#if session.current}
          <span class="here">{w.here}</span>
        {:else}
          <Button variant="quiet" onclick={() => run("revoke", session.id)}>{w.signOut}</Button>
        {/if}
      </div>
    {/each}
    <p>{list.sessions.length === 1 ? w.only : w.tip}</p>
    <h3>{w.computers}</h3>
    {#each list.computers as computer (computer.id)}
      <Row title={computer.name} line={w.last(timestamp(computer.lastUsedAt))} />
      {#if editing === computer.id}
        <TextField label={w.itsName} most={60} bind:value={name} focusNow />
        <div class="pair">
          <Button state={busy ? "busy" : "rest"} onclick={() => run("rename", computer.id)}>
            {words.cookies.save}
          </Button>
          <Button
            variant="quiet"
            state={busy ? "disabled" : "rest"}
            onclick={() => {
              editing = "";
              failed = false;
            }}
          >
            {w.cancelRename}
          </Button>
        </div>
      {:else}
        <div class="pair">
          <Button
            variant="quiet"
            onclick={() => {
              editing = computer.id;
              name = computer.name;
            }}
          >
            {w.rename}
          </Button>
          <Button variant="remove" onclick={() => run("remove", computer.id)}>{w.remove}</Button>
        </div>
      {/if}
    {:else}<p>{w.empty}</p>{/each}
  </div>
  {#snippet actions()}
    {#if failed}<FieldError text={words.common.didntSave} />{:else if message}<p role="status">{message}</p>{/if}
    {#if list.sessions.length > 1}
      <Button wide variant="quiet" state={busy ? "busy" : "rest"} onclick={() => run("others")}>{w.others}</Button>
    {:else}<Button wide onclick={onback}>{words.common.done}</Button>{/if}
  {/snippet}
</Card>

<style>
  .device,
  .pair {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2);
  }
  .here {
    color: var(--pay-light);
    font-weight: var(--weight-strong);
    font-size: var(--text-sm);
  }
  .pair {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  h3,
  p {
    margin-block: var(--space-3);
  }
</style>
