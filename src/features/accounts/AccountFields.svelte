<!-- Linktree account edits, using the same fields as getting in. -->
<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import AddressField from "../../lib/ui/AddressField.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import CodeBoxes from "../../lib/ui/CodeBoxes.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import PasswordField from "../../lib/ui/PasswordField.svelte";
  import PhoneField from "../../lib/ui/PhoneField.svelte";
  import PickerList from "../../lib/ui/PickerList.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { change, type Settings } from "./settings.ts";
  import { dialedNumber } from "./getting-in.ts";
  import { COUNTRIES } from "./countries.ts";
  import { validHandle } from "./handle.ts";

  type Edit = "name" | "phone" | "password" | "feed";
  type Step = Edit | "current" | "forgot" | "check" | "reset" | "confirm" | "ask";
  let { settings, section, sample, onback, onclose, onlanguage }: {
    settings: Settings; section: Edit; sample?: "phone" | "confirm" | "ask";
    onback: () => void; onclose: () => void; onlanguage: () => void;
  } = $props();
  const words = getWords(), w = words.settings, a = words.gettingIn;
  const initial = untrack(() => settings);
  const formId = $props.id();
  let step = $state<Step>(untrack(() => sample ?? (section === "phone" ? "current" : section)));
  let name = $state(initial.name), handle = $state(initial.handle);
  let suggestions = $state<string[]>([]);
  let available = $state(initial.handle);
  let password = $state(""), fresh = $state(""), code = $state(""), proof = "";
  let phone = $state(untrack(() => sample === "confirm" ? "3125550142" : ""));
  let country = $state(COUNTRIES.find(c => c.open && c.code === initial.country) ?? COUNTRIES[0]!);
  let picking = $state(false);
  const choices = COUNTRIES.map(c => ({ value: c.code, label: c.name, aside: c.open ? c.dialing : c.dialing + " · " + a.closed }));
  let parent = $state(initial.parent), learning = $state(initial.learning);
  let busy = $state(false), saved = $state(false), reason = $state("");
  const checking = $derived(step === "check" || step === "confirm");
  const number = $derived(dialedNumber(country.dialing, phone));
  const titles = { name: w.name, phone: w.phone, current: w.first, password: a.password, forgot: a.title.forgot,
    check: a.title.code, confirm: a.title.code, reset: a.title.newpw, ask: a.title.parent, feed: w.feed };
  const title = $derived(!saved ? titles[step] : step === "name" ? w.savedName : step === "confirm" ? w.savedPhone : w.savedPassword);
  const status = $derived(busy ? "saving" : reason ? "failed" : saved ? "saved" : checking ? "code" : "rest");
  const error = $derived(({ wrongpw: a.wrongpw, locked: a.locked, short: a.short, many: a.many, old: words.code.tooOld,
    wrong: words.code.wrong, shortph: words.field.phoneTooShort, usedph: w.usedph, shutph: w.shutph,
    own: a.own, invalid: w.invalid, badaddr: w.badaddr, expired: w.expired, noconn: a.noconn,
    "bad-phone": words.field.phoneTooShort, "too-many": a.many, "not-sent": a.parentFailed } as Record<string, string>)[reason] ?? words.common.didntSave);
  const primary = $derived(checking ? words.code.check : step === "current" ? a.next : step === "phone" || step === "forgot" ? a.text :
    step === "ask" ? a.parent : step === "feed" ? parent === "waiting" ? w.cancel : parent === "no" ? w.again : a.title.parent : words.cookies.save);

  const controller = new AbortController();
  let lookup: AbortController | undefined;
  onDestroy(() => { controller.abort(); lookup?.abort(); });

  async function checkAddress(value: string) {
    lookup?.abort();
    suggestions = [];
    reason = "";
    available = initial.handle;
    if (!value || value === initial.handle) return;
    if (!validHandle(value) || value.includes("-")) { reason = "badaddr"; return; }
    const request = lookup = new AbortController();
    try {
      const result = await change("available", { handle: value }, request.signal);
      if (request.signal.aborted) return;
      if (result.outcome === "free") available = value;
      else { reason = result.outcome; suggestions = result.suggestions ?? []; }
    } catch { if (!request.signal.aborted) reason = "noconn"; }
  }

  function show(next: Step) {
    if (busy) return;
    reason = code = password = fresh = "";
    step = next;
  }
  function back() {
    if (saved) return onback();
    if (step === "confirm") show("phone");
    else if (step === "check" || step === "reset") show("forgot");
    else if (step === "ask") show("feed");
    else if (step === "forgot" || step === "phone") show(section === "phone" ? "current" : "password");
    else onback();
  }

  async function askParent(cancel: boolean) {
    const response = await fetch("/api/accounts/parent-ask", {
      method: cancel ? "DELETE" : "POST", headers: { "content-type": "application/json" },
      body: cancel ? undefined : JSON.stringify({ country: country.code, phone }), signal: controller.signal,
    });
    if (!response.ok) { reason = "failed"; return; }
    if (cancel) { parent = "none"; return; }
    const { outcome } = await response.json();
    if (["texted", "waiting", "has-yes"].includes(outcome)) {
      parent = outcome === "has-yes" ? "yes" : "waiting";
      step = "feed";
      phone = "";
    } else reason = outcome;
  }

  async function submit(action: Step | "learning" = step) {
    if (busy) return;
    if ((action === "password" || action === "reset") && (fresh.length < 8 || fresh.length > 128)) {
      reason = "short";
      return;
    }
    if ((action === "ask" || action === "phone") && !country.open) { reason = "shutph"; return; }
    if (action === "feed" && parent !== "waiting") return show("ask");
    lookup?.abort();
    reason = "";
    busy = true;
    try {
      if (action === "feed" || action === "ask") return await askParent(action === "feed");
      const values: Record<string, string> = action === "name" ? { name, handle } :
        action === "learning" ? { on: String(learning) } : { country: country.code, phone, password, fresh, code, proof };
      const result = await change(action, values, controller.signal);
      if (controller.signal.aborted) return;
      if (result.proof) proof = result.proof;
      if (result.outcome === "ok") { step = action === "current" ? "phone" : "reset"; password = code = ""; }
      else if (result.outcome === "sent") { step = action === "phone" ? "confirm" : "check"; code = ""; }
      else if (result.outcome === "saved") {
        password = fresh = code = proof = "";
        saved = action !== "learning";
      } else {
        reason = result.outcome;
        suggestions = result.suggestions ?? [];
        if (reason === "expired") step = action === "reset" ? "forgot" : "current";
        if (checking) code = "";
      }
    } catch { reason = "noconn"; }
    finally {
      if (action === "learning" && reason) learning = !learning;
      busy = false;
    }
  }
</script>

{#if picking}
  <Card open look="solid" title={a.country} {onlanguage} onback={() => picking = false} onclose={() => picking = false}>
    <PickerList label={a.country} {choices} pageSize={12} onpick={value => {
      country = COUNTRIES.find(c => c.code === value)!;
      reason = country.open ? "" : "shutph";
      picking = false;
    }} />
  </Card>
{:else}
  <Card open look="solid" {title} onback={back} {onclose} {onlanguage}>
    <form inert={busy} id={formId} data-state={status} data-settings={step} onsubmit={event => { event.preventDefault(); void submit(); }}>
      {#if saved}
        <p role="status">{step === "name" ? w.page(handle) : step === "confirm" ? w.changedPhone(number) : w.nextPassword}</p>
      {:else if step === "name"}
        <TextField label={w.display} bind:value={name} most={40} />
        <AddressField label={a.address} bind:value={handle} taken={reason === "taken"} {suggestions} oninput={checkAddress}
          checked={available === handle && !!handle} />
        {#if settings.addressNote}<p data-address-note>{settings.addressNote}</p>{/if}
      {:else if step === "current"}
        <p>{w.why}</p>
        <PasswordField label={a.yourPassword} bind:value={password} />
      {:else if step === "phone" || step === "ask"}
        <p>{step === "ask" ? w.ask : w.number(settings.ending)}</p>
        <PhoneField label={step === "ask" ? a.parentPhone : w.newPhone} country={country.dialing}
          bind:value={phone} oncountry={() => picking = true} />
        {#if step === "phone"}<p>{w.checkPhone}</p>{/if}
      {:else if checking}
        <p>{step === "confirm" ? a.sent(number) : w.sent(settings.ending)}</p>
        <CodeBoxes fieldsOnly bind:value={code} />
      {:else if step === "forgot"}
        <p>{w.forgot(settings.ending)}</p>
      {:else if step === "password" || step === "reset"}
        {#if step === "password"}<PasswordField label={w.current} bind:value={password} />{/if}
        <PasswordField fresh label={a.newPassword} bind:value={fresh} hint={a.passwordHint} />
      {:else}
        {#if parent === "yes"}
          <Switch title={w.learn} line={w.parent.yes} bind:checked={learning} state={busy ? "saving" : "rest"} onchange={on => { learning = on; void submit("learning"); }} />
        {:else}<strong>{w.learn}</strong><p>{w.parent[parent]}</p>{/if}
      {/if}
      {#if reason && reason !== "taken"}<FieldError text={error} />{/if}
    </form>
    {#snippet actions()}
      <div class="buttons">
        {#if saved || (step === "feed" && parent === "yes")}
          <Button wide onclick={onback}>{words.common.done}</Button>
        {:else}
          <Button wide form={formId} type="submit" busyWord={checking ? words.code.checking : words.common.saving}
            state={busy ? "busy" : "rest"}>{primary}</Button>
          {#if step === "password" || step === "current"}
            <Button variant="link" onclick={() => show("forgot")}>{a.title.forgot}</Button>
          {:else if checking}
            <Button variant="link" onclick={() => submit(step === "confirm" ? "phone" : "forgot")}>{words.code.resend}</Button>
          {/if}
        {/if}
      </div>
    {/snippet}
  </Card>
{/if}

<style>
  form, .buttons { display: grid; gap: var(--space-3); min-width: 0; overflow-wrap: anywhere; }
  @media (orientation: landscape) and (max-height: 31.25rem) {
    .buttons:has(> :global(:nth-child(2))) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
</style>
