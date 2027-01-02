<!-- Game Pass account sign-in, arranged as staff.html #login: one question and one action at a time. -->
<script lang="ts">
  import { applyAction, enhance, type SubmitFunction } from "$app/forms";
  import { onMount, tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import CodeBoxes from "../../lib/ui/CodeBoxes.svelte";
  import CopyButton from "../../lib/ui/CopyButton.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import PasswordField from "../../lib/ui/PasswordField.svelte";
  import PhoneField from "../../lib/ui/PhoneField.svelte";
  import PickerList from "../../lib/ui/PickerList.svelte";
  import QRBox from "../../lib/ui/QRBox.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import { hides } from "../../lib/ui/hides.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickEmailWords } from "../../lib/words/email/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { COUNTRIES } from "../accounts/accounts.browser.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import type { Door, DoorProblem } from "./rooms/sign-in.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { visit } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { timedFetch } from "../../lib/machines/budget.ts";

  let {
    door,
    problem: told,
    sample,
  }: {
    door: Door;
    problem?: DoorProblem;
    sample?: { problem?: DoorProblem | "noconn"; busy?: true; asking?: true; typing?: true; code?: string };
  } = $props();
  const words = getWords(),
    a = words.gettingIn,
    e = pickEmailWords(words.locale);
  const s = pickStaffWords(words.locale),
    w = s.signIn;
  const initial = untrack(() => sample);
  const newPassword = () => visit("/forgot-password?next=/staff/sign-in");
  const choices = COUNTRIES.map(c => ({
    value: c.code,
    label: c.name,
    aside: [c.dialing, c.emailOnly ? e.emailOnly : !c.open && a.closed].filter(Boolean).join(" · "),
  }));

  let country = $state(COUNTRIES.find(c => c.open) ?? COUNTRIES[0]!);
  /** Staff sign in as members do: by email, and by phone for someone who joined with one. */
  let byEmail = $state(hides("phone"));
  let phone = $state(""),
    email = $state(""),
    password = $state(""),
    code = $state(initial?.code ?? "");
  let picking = $state(false),
    language = $state(false);
  let asking = $state(!!initial?.asking),
    typing = $state(!!initial?.typing),
    busy = $state(!!initial?.busy);
  let problem = $state<DoorProblem | "noconn" | undefined>(untrack(() => told) ?? initial?.problem);
  let locked = $state(untrack(() => problem) === "locked");
  let root = $state<HTMLElement>();

  const step = $derived(locked ? "locked" : door.state);
  const lost = $derived(asking && (door.state === "code" || door.state === "locked"));
  const wrong = $derived(problem === "wrong" || problem === "changed");
  const phase = $derived(busy ? "busy" : lost ? "lost" : wrong && step !== "locked" ? "wrong" : step);
  const boxes = $derived(busy ? "checking" : wrong ? "wrong" : "waiting");
  const error = $derived(
    !problem || wrong || problem === "locked"
      ? undefined
      : problem === "badphone"
        ? byEmail
          ? e.wrong
          : words.field.phoneTooShort
        : problem === "wrongpw"
          ? byEmail
            ? w.wrongPair
            : w.wrongPassword
          : problem === "many"
            ? a.many
            : problem === "noconn"
              ? s.shell.connection
              : s.shell.nogo,
  );
  // The field at fault says so itself. A wrong pair shows on the password, in words that cover both.
  const phoneError = $derived(
    problem === "badphone" && door.state === "password" && door.name === null ? error : undefined,
  );
  const passwordError = $derived(problem === "wrongpw" ? error : undefined);
  const loose = $derived(lost || phoneError || passwordError ? undefined : error);

  function ask(open: boolean) {
    problem = undefined;
    asking = open;
  }

  /** Shows why a press failed, and puts the person where they can put it right. */
  async function failed(why: typeof problem) {
    problem = why;
    busy = false;
    if (why === "locked") locked = true;
    if (why !== "failed" && why !== "noconn") code = "";
    await tick();
    if (lost) return;
    if (step === "locked") giveFocus(root?.querySelector("h1"));
    else giveFocus([...(root?.querySelectorAll<HTMLInputElement>("form input") ?? [])].at(why === "badphone" ? 0 : -1));
  }

  onMount(() => {
    if (told) void failed(told);
  });

  const submit: SubmitFunction<Record<string, unknown>, { problem: DoorProblem }> = ({ formData, cancel }) => {
    if (busy) return cancel();
    if (door.state === "password") {
      if (door.name === null) {
        formData.set("country", country.code);
        formData.set(...((byEmail ? ["email", email] : ["phone", phone]) as [string, string]));
      }
      formData.set("password", password);
    } else if (!asking) formData.set("code", code);
    busy = true;
    problem = undefined;
    return async ({ result }) => {
      const why = result.type === "failure" ? result.data?.problem : undefined;
      if (result.type === "redirect" || why === "changed") return applyAction(result);
      await failed(why ?? (result.type === "error" && result.status ? "failed" : "noconn"));
    };
  };

  async function leave() {
    if (busy) return;
    busy = true;
    problem = undefined;
    const response = await timedFetch("/sign-out", { method: "POST" }).catch(() => null);
    if (response?.ok) return location.reload();
    await failed(response ? "failed" : "noconn");
  }
</script>

{#snippet head(title: string, line: string, small?: string)}
  <div class="head">
    {#if small}<small>{small}</small>{/if}
    <h1 tabindex="-1">{title}</h1>
    <p>{line}</p>
  </div>
{/snippet}
{#snippet notMe(name: string)}
  <Button variant="link" onclick={leave}>{w.not(name)}</Button>
{/snippet}
{#snippet sent(ask: "lead" | "owner")}
  <p class="sent" role="status"><Icon name="check" /><span>{w.lost.sent[ask]}</span></p>
{/snippet}

<StaffPage title={s.shell.title} tab={w.title} {phase}>
  <div
    bind:this={root}
    class="door"
    class:wide={step === "set-up"}
    class:pair={step !== "locked" && step !== "set-up" && door.state !== "out" && door.state !== "paused"}
    data-staff-sign-in
    data-state={phase}
  >
    {#if door.state === "out"}
      <EmptyState
        page
        icon="lock"
        title={w.out.title}
        line={w.out.line}
        action={w.out.go}
        onaction={() => visit("/feed")}
      />
    {:else if door.state === "paused"}
      <EmptyState
        page
        icon="lock"
        title={w.paused.title}
        line={w.paused.line}
        action={w.out.go}
        onaction={() => visit("/feed")}
      />
    {:else if door.state === "password"}
      {@render head(w.title, door.name === null ? (byEmail ? w.firstEmail : w.first) : w.setUp.again)}
      <form method="post" action="?/sign-in" use:enhance={submit} inert={busy}>
        {#if door.name === null && byEmail}
          <TextField
            label={words.field.email}
            type="email"
            inputmode="email"
            autocomplete="email"
            bind:value={email}
            error={phoneError}
          />
        {:else if door.name === null}
          <PhoneField
            label={a.phoneHint}
            bind:value={phone}
            country={country.dialing}
            error={phoneError}
            oncountry={() => (picking = true)}
          />
        {/if}
        <PasswordField label={a.yourPassword} bind:value={password} error={passwordError} />
        {#if loose}<FieldError text={loose} />{/if}
        <Button wide type="submit" busyWord={w.busy} state={busy ? "busy" : "rest"}>{w.go}</Button>
      </form>
      <div class="links" inert={busy}>
        <Button variant="link" onclick={newPassword}>{a.title.forgot}</Button>
        {#if door.name !== null}{@render notMe(door.name)}
        {:else if hides("phone")}
          <Button
            variant="link"
            onclick={() => {
              byEmail = !byEmail;
              problem = undefined;
            }}
          >
            {byEmail ? e.byPhone : e.useEmail}
          </Button>
        {/if}
      </div>
    {:else if door.state === "set-up"}
      {@render head(w.setUp.title, typing ? w.setUp.typed : w.setUp.line, w.setUp.welcome(door.name))}
      <div class="key">
        {#if typing}
          <code>
            {#each door.key.match(/.{1,16}/g)! as half (half)}<span>{half.match(/.{1,4}/g)!.join(" ")}</span>{/each}
          </code>
          <CopyButton label={w.setUp.copy} text={door.key} />
          <Button variant="link" onclick={() => (typing = false)}>{w.setUp.showPicture}</Button>
        {:else}
          <QRBox name={door.name} label={w.setUp.picture} link={door.link} />
          <p class="more">
            {w.setUp.cant}
            <Button variant="link" onclick={() => (typing = true)}>{w.setUp.type}</Button>
          </p>
        {/if}
      </div>
      <form method="post" action="?/set-up" use:enhance={submit}>
        <CodeBoxes
          fieldsOnly
          label={w.code}
          wrong={w.setUp[`${problem === "changed" ? "changed" : "wrong"}${typing ? "Typed" : ""}`]}
          now={boxes}
          bind:value={code}
        />
        {#if loose}<FieldError text={loose} />{/if}
        <Button wide type="submit" busyWord={w.busy} state={busy ? "busy" : code.length < 6 ? "disabled" : "rest"}>
          {s.shell.done}
        </Button>
        <div class="links" inert={busy}>
          {@render notMe(door.name)}
          {#if problem === "changed"}<Button variant="link" onclick={newPassword}>{w.setUp.password}</Button>{/if}
        </div>
      </form>
    {:else if step === "locked"}
      {@const mayAsk = !door.asked && door.ask !== "self"}
      {@render head(w.locked.title, w.locked.line)}
      {#if door.asked && door.ask !== "self"}{@render sent(door.ask)}{/if}
      {#if loose}<FieldError text={loose} />{/if}
      {#if mayAsk && door.ask !== "self"}<Button wide onclick={() => ask(true)}>{w.lost.ask[door.ask]}</Button>{/if}
      <Button wide variant={mayAsk ? "quiet" : "main"} onclick={() => location.reload()}>
        {words.common.tryAgain}
      </Button>
      <div class="links" inert={busy}>
        {#if door.ask === "self"}<Button variant="link" onclick={() => ask(true)}>{w.lost.open}</Button>{/if}
        {@render notMe(door.name)}
      </div>
    {:else}
      {@render head(w.title, w.line)}
      <p class="who">
        <span class="face" aria-hidden="true">
          <Face src={door.photo ?? undefined} name={door.name} size="small" />
        </span><span>
          <b>{door.name}</b> · {w.who}
        </span>
      </p>
      <form method="post" action="?/sign-in" use:enhance={submit}>
        <CodeBoxes fieldsOnly label={w.code} wrong={w.wrong} now={boxes} bind:value={code} />
        {#if loose}<FieldError text={loose} />{/if}
        <Button wide type="submit" busyWord={w.busy} state={busy ? "busy" : code.length < 6 ? "disabled" : "rest"}>
          {w.go}
        </Button>
      </form>
      {#if door.asked && door.ask !== "self"}{@render sent(door.ask)}{/if}
      <div class="links" inert={busy}>
        {#if !door.asked}<Button variant="link" onclick={() => ask(true)}>{w.lost.open}</Button>{/if}
        {@render notMe(door.name)}
      </div>
    {/if}
  </div>
</StaffPage>

<!-- Both cards stay on the page while shut: a card taken off it cannot give the focus back to what opened it. -->
{#if door.state === "password" && door.name === null}
  <Card
    open={picking}
    look="solid"
    title={a.country}
    onlanguage={() => (language = true)}
    onclose={() => (picking = false)}
  >
    <PickerList
      label={a.country}
      {choices}
      pageSize={12}
      onpick={value => {
        country = COUNTRIES.find(c => c.code === value)!;
        picking = false;
      }}
    />
  </Card>
{/if}
{#if "ask" in door}
  {@const who = door.ask}
  <Card
    open={lost}
    look="solid"
    title={w.lost.open}
    {busy}
    onlanguage={() => (language = true)}
    onclose={() => ask(false)}
  >
    <p>{w.lost[who]}</p>
    {#if error}<FieldError text={error} />{/if}
    {#snippet actions()}
      {#if who === "self"}
        <Button wide onclick={() => ask(false)}>{s.shell.close}</Button>
      {:else}
        <form method="post" action="?/lost-phone" use:enhance={submit}>
          <Button wide type="submit" busyWord={words.common.sending} state={busy ? "busy" : "rest"}>
            {w.lost.ask[who]}
          </Button>
        </form>
      {/if}
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  .door,
  form,
  .head,
  .key {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  .door {
    width: 100%;
    max-width: var(--card-width-upright);
    margin-inline: auto;
    justify-items: start;
  }
  .door > :global(.empty),
  form {
    width: 100%;
  }
  .door > :global(.empty) {
    justify-self: center;
  }
  .head {
    gap: var(--space-2);
  }
  .head p,
  .more {
    color: var(--sage);
  }
  .who,
  .sent {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    padding: var(--space-3);
    border-radius: var(--radius-tile);
    background: var(--felt-raised);
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-4);
  }
  .door :global(.link) {
    line-height: var(--line-text);
    text-align: start;
  }
  .face {
    display: grid;
  }
  b {
    font-weight: var(--weight-strong);
  }
  h1:focus {
    outline: none;
  }
  .key {
    justify-items: center;
    width: 100%;
  }
  .more {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 0 var(--space-2);
  }
  code {
    padding: var(--space-4);
    border-radius: var(--radius-tile);
    background: var(--felt-raised);
    font-size: var(--text-lg);
    text-align: center;
    user-select: all;
  }
  code span {
    display: block;
    white-space: nowrap;
  }
  @media (min-width: 48rem) {
    .wide {
      max-width: var(--page-width);
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-5);
      align-items: center;
    }
    .wide .head {
      grid-column: 1 / -1;
    }
  }
  /* A phone on its side: the form stands beside the words, so its button is on the screen without a scroll. */
  @media (min-width: 37.5rem) and (max-height: 31.25rem) and (orientation: landscape) {
    .door {
      gap: var(--space-3) var(--space-5);
    }
    .wide,
    .pair {
      max-width: var(--page-width);
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
    }
    .pair {
      grid-template-rows: repeat(3, auto) 1fr;
    }
    .pair form {
      grid-column: 2;
      grid-row: 1 / span 4;
    }
    .wide .head {
      grid-column: 1 / -1;
      grid-template-columns: subgrid;
      column-gap: var(--space-5);
    }
    .wide .head p {
      grid-column: 2;
      grid-row: 1 / span 2;
    }
    form {
      gap: var(--space-3);
    }
    .door > :global(.empty) {
      padding-block: 0;
    }
  }
</style>
