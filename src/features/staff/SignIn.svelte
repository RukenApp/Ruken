<!-- Game Pass account sign-in, arranged as staff.html #login: one question and one action at a time. -->
<script lang="ts">
  import { applyAction, enhance, type SubmitFunction } from "$app/forms";
  import { tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import CodeBoxes from "../../lib/ui/CodeBoxes.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import PasswordField from "../../lib/ui/PasswordField.svelte";
  import PhoneField from "../../lib/ui/PhoneField.svelte";
  import PickerList from "../../lib/ui/PickerList.svelte";
  import QRBox from "../../lib/ui/QRBox.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { COUNTRIES } from "../accounts/accounts.browser.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import type { Door, DoorProblem } from "./rooms/sign-in.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { visit } from "./views.ts";

  let { door, sample }: { door: Door; sample?: { problem?: DoorProblem; busy?: true; asking?: true; typing?: true; code?: string } } = $props();
  const words = getWords(), a = words.gettingIn;
  const s = pickStaffWords(words.locale), w = s.signIn;
  const initial = untrack(() => sample);
  const choices = COUNTRIES.map(c => ({ value: c.code, label: c.name, aside: c.open ? c.dialing : c.dialing + " · " + a.closed }));

  let country = $state(COUNTRIES.find(c => c.open) ?? COUNTRIES[0]!);
  let phone = $state(""), password = $state(""), code = $state(initial?.code ?? "");
  let picking = $state(false), language = $state(false);
  let asking = $state(!!initial?.asking), typing = $state(!!initial?.typing), busy = $state(!!initial?.busy);
  let problem = $state<DoorProblem | "noconn" | undefined>(initial?.problem);
  let form = $state<HTMLFormElement>();

  const step = $derived(problem === "locked" ? "locked" : door.state);
  const lost = $derived(asking && (door.state === "code" || door.state === "locked"));
  const phase = $derived(busy ? "busy" : lost ? "lost" : step === "code" && problem === "wrong" ? "wrong" : step);
  const boxes = $derived(busy ? "checking" : problem === "wrong" ? "wrong" : "waiting");
  const error = $derived(!problem || problem === "wrong" || problem === "locked" ? undefined
    : problem === "badphone" ? words.field.phoneTooShort : problem === "wrongpw" ? w.wrongPassword
    : problem === "many" ? a.many : problem === "noconn" ? s.shell.connection : s.shell.nogo);

  const submit: SubmitFunction<Record<string, unknown>, { problem: DoorProblem }> = ({ formData, cancel }) => {
    if (busy) return cancel();
    if (door.state === "password") {
      if (door.name === null) { formData.set("country", country.code); formData.set("phone", phone); }
      formData.set("password", password);
    } else if (!asking) formData.set("code", code);
    busy = true;
    problem = undefined;
    return async ({ result }) => {
      if (result.type === "redirect") return applyAction(result);
      problem = result.type === "failure" && result.data ? result.data.problem : result.type === "error" && result.status ? "failed" : "noconn";
      busy = false;
      code = "";
      await tick();
      if (problem === "wrong") form?.querySelector("input")?.focus();
    };
  };

  async function leave() {
    if (busy) return;
    busy = true;
    try {
      const response = await fetch("/sign-out", { method: "POST" });
      if (response.ok) return location.reload();
      problem = "failed";
    } catch { problem = "noconn"; }
    busy = false;
  }
</script>

{#snippet head(title: string, line: string, small?: string)}
  <div class="head">{#if small}<small>{small}</small>{/if}<h1>{title}</h1><p>{line}</p></div>
{/snippet}
{#snippet notMe(name: string)}
  <Button variant="link" onclick={leave}>{w.not(name)}</Button>
{/snippet}
{#snippet sent(ask: "lead" | "owner")}
  <p class="sent" role="status"><Icon name="check" /><span>{w.lost.sent[ask]}</span></p>
{/snippet}

<StaffPage title={s.shell.title} {phase} blocked={lost || picking}>
  <div class="door" class:wide={door.state === "set-up"} data-staff-sign-in data-state={phase}>
    {#if door.state === "out"}
      <EmptyState icon="lock" title={w.out.title} line={w.out.line} action={w.out.go} onaction={() => visit("/feed")} />
    {:else if door.state === "paused"}
      <EmptyState icon="lock" title={w.paused.title} line={w.paused.line} action={w.out.go} onaction={() => visit("/feed")} />
    {:else if door.state === "password"}
      {@render head(w.title, door.name === null ? w.first : w.setUp.again)}
      <form bind:this={form} method="post" action="?/sign-in" use:enhance={submit} inert={busy}>
        {#if door.name === null}
          <PhoneField label={a.phoneHint} bind:value={phone} country={country.dialing} oncountry={() => picking = true} />
        {/if}
        <PasswordField label={a.yourPassword} bind:value={password} />
        {#if error}<FieldError text={error} />{/if}
        <Button wide type="submit" busyWord={w.busy} state={busy ? "busy" : "rest"}>{w.go}</Button>
      </form>
      {#if door.name !== null}{@render notMe(door.name)}{/if}
    {:else if door.state === "set-up"}
      {@render head(w.setUp.title, w.setUp.line, w.setUp.welcome(door.name))}
      <div class="key">
        {#if typing}
          <p>{w.setUp.typed}</p>
          <code>{door.key.match(/.{1,4}/g)!.join(" ")}</code>
          <Button variant="link" onclick={() => typing = false}>{w.setUp.showPicture}</Button>
        {:else}
          <QRBox name={door.name} label={w.setUp.picture} link={door.link} />
          <p class="more">{w.setUp.cant} <Button variant="link" onclick={() => typing = true}>{w.setUp.type}</Button></p>
        {/if}
      </div>
      <form bind:this={form} method="post" action="?/set-up" use:enhance={submit}>
        <CodeBoxes fieldsOnly label={w.code} wrong={w.wrong} now={boxes} bind:value={code} />
        {#if error}<FieldError text={error} />{/if}
        <Button wide type="submit" busyWord={w.busy} state={busy ? "busy" : code.length < 6 ? "disabled" : "rest"}>{s.shell.done}</Button>
        <div class="links">{@render notMe(door.name)}</div>
      </form>
    {:else if step === "locked"}
      {@render head(w.locked.title, door.ask === "self" ? w.locked.owner : w.locked.line)}
      {#if door.asked && door.ask !== "self"}{@render sent(door.ask)}
      {:else}<Button wide onclick={() => asking = true}>{door.ask === "self" ? w.lost.open : w.lost.ask[door.ask]}</Button>{/if}
      {@render notMe(door.name)}
    {:else}
      {@render head(w.title, w.line)}
      <p class="who"><span aria-hidden="true"><Face name={door.name} size="small" /></span>{w.who(door.name)}</p>
      <form bind:this={form} method="post" action="?/sign-in" use:enhance={submit}>
        <CodeBoxes fieldsOnly label={w.code} wrong={w.wrong} now={boxes} bind:value={code} />
        {#if error}<FieldError text={error} />{/if}
        <Button wide type="submit" busyWord={w.busy} state={busy ? "busy" : code.length < 6 ? "disabled" : "rest"}>{w.go}</Button>
      </form>
      {#if door.asked && door.ask !== "self"}{@render sent(door.ask)}{/if}
      <div class="links">
        {#if !door.asked}<Button variant="link" onclick={() => asking = true}>{w.lost.open}</Button>{/if}
        {@render notMe(door.name)}
      </div>
    {/if}
  </div>
</StaffPage>

{#if picking}
  <Card open look="solid" title={a.country} onlanguage={() => language = true} onclose={() => picking = false}>
    <PickerList label={a.country} {choices} pageSize={12} onpick={value => {
      country = COUNTRIES.find(c => c.code === value)!;
      picking = false;
    }} />
  </Card>
{/if}
{#if lost && "ask" in door}
  {@const { ask } = door}
  <Card open look="solid" title={w.lost.open} {busy} onlanguage={() => language = true} onclose={() => asking = false}>
    <p>{w.lost[ask]}</p>
    {#if error}<FieldError text={error} />{/if}
    {#snippet actions()}
      {#if ask === "self"}
        <Button wide onclick={() => asking = false}>{s.shell.close}</Button>
      {:else}
        <form method="post" action="?/lost-phone" use:enhance={submit}>
          <Button wide type="submit" busyWord={words.common.sending} state={busy ? "busy" : "rest"}>{w.lost.ask[ask]}</Button>
        </form>
      {/if}
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  .door, form, .head, .key { display: grid; gap: var(--space-4); min-width: 0; }
  .door { width: 100%; max-width: var(--card-width-upright); margin-inline: auto; justify-items: start; }
  .door > :global(.empty), form { width: 100%; }
  .door > :global(.empty) { justify-self: center; }
  .head { gap: var(--space-2); }
  .head p, .more { color: var(--sage); }
  .who, .sent { display: flex; align-items: center; gap: var(--space-3); width: 100%; padding: var(--space-3); border-radius: var(--radius-tile); background: var(--felt-raised); }
  .links { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-4); }
  .door :global(.link) { text-align: start; }
  .key { justify-items: center; width: 100%; }
  .more { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0 var(--space-2); }
  code { padding: var(--space-4); border-radius: var(--radius-tile); background: var(--felt-raised); font-size: var(--text-lg); text-align: center; user-select: all; }
  @media (min-width: 48rem) {
    .wide { max-width: var(--page-width); grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-5); align-items: center; }
    .wide .head { grid-column: 1 / -1; }
  }
  @media (min-width: 48rem) and (max-height: 31.25rem) {
    .wide { grid-template-columns: fit-content(50%) minmax(0, 1fr); gap: var(--space-3) var(--space-5); }
  }
</style>
