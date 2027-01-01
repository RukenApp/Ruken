<!-- Linktree account edits, using the same fields as getting in. -->
<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import AddressField from "../../lib/ui/AddressField.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import CodeBoxes from "../../lib/ui/CodeBoxes.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import PasswordField from "../../lib/ui/PasswordField.svelte";
  import PhoneField from "../../lib/ui/PhoneField.svelte";
  import PickerList from "../../lib/ui/PickerList.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import SwitchList from "../../lib/ui/SwitchList.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import TwoWays from "../../lib/ui/TwoWays.svelte";
  import { hides } from "../../lib/ui/hides.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickSettingsWords } from "../../lib/words/settings/index.ts";
  import { pickEmailWords } from "../../lib/words/email/index.ts";
  import { pickYouWords } from "../../lib/words/you/index.ts";
  import { change, type Settings } from "./settings.ts";
  import { dialedNumber } from "./getting-in.ts";
  import { COUNTRIES, countriesIn, countryName, textsReach } from "./countries.ts";
  import { validHandle } from "./handle.ts";
  import { timedFetch } from "../../lib/machines/budget.ts";

  type Edit = "name" | "phone" | "email" | "password" | "feed";
  type Step = Edit | "current" | "forgot" | "check" | "reset" | "confirm" | "ask";
  let {
    settings,
    section,
    sample,
    onback,
    onclose,
    onlanguage,
  }: {
    settings: Settings;
    section: Edit;
    sample?: "phone" | "email" | "confirm" | "ask";
    onback: () => void;
    onclose: () => void;
    onlanguage: () => void;
  } = $props();
  const words = getWords(),
    w = pickSettingsWords(words.locale),
    a = words.gettingIn,
    e = pickEmailWords(words.locale),
    feed = pickYouWords(words.locale);
  const initial = untrack(() => settings);
  const formId = $props.id();
  let step = $state<Step>(untrack(() => sample ?? (section === "phone" || section === "email" ? "current" : section)));
  let name = $state(initial.name),
    handle = $state(initial.handle);
  let suggestions = $state<string[]>([]);
  let available = $state(initial.handle);
  let password = $state(""),
    fresh = $state(""),
    code = $state(""),
    proof = "";
  let phone = $state(untrack(() => (sample === "confirm" ? "3125550142" : "")));
  let email = $state(untrack(() => (sample === "confirm" ? "rosa@example.com" : "")));
  /** A new phone number or email, or a parent's: which one is being typed. */
  let way = $state<"phone" | "email">(untrack(() => (section === "email" || hides("phone") ? "email" : "phone")));
  const ways = [
    { value: "phone", label: e.ways.phone },
    { value: "email", label: e.ways.email },
  ] as const;
  /** Their codes go to the phone, or to the email of someone who has no phone. */
  const phoneless = !initial.ending;
  /** Nobody is texted, so a code can only go to an email. */
  const mailOnly = hides("phone");
  const adds = $derived(way === "email" ? !initial.email : phoneless);
  let country = $state(COUNTRIES.find(c => textsReach(c) && c.code === initial.country) ?? COUNTRIES[0]!);
  let picking = $state(false);
  const choices = countriesIn(words.locale).map(c => ({
    value: c.code,
    label: c.name,
    aside: textsReach(c) ? c.dialing : c.dialing + " · " + (c.open ? e.emailOnly : a.closed),
  }));
  let parent = $state(initial.parent);
  let busy = $state(false),
    saved = $state(false),
    reason = $state("");
  const checking = $derived(step === "check" || step === "confirm");
  const number = $derived(way === "email" ? email.trim() : dialedNumber(country.dialing, phone));
  const by = $derived(way === "email" ? { ...a, ...e.gettingIn, title: { ...a.title, ...e.gettingIn.title } } : a);
  const codeWords = $derived(
    (step === "check" ? phoneless : way === "email") ? { ...words.code, ...e.code } : words.code,
  );
  const badName = $derived(way === "email" ? e.wrong : words.field.phoneTooShort);
  const titles = $derived({
    name: w.name,
    phone: w.phone,
    email: words.field.email,
    current: w.first,
    password: a.password,
    forgot: a.title.forgot,
    check: phoneless ? e.gettingIn.title.code : a.title.code,
    confirm: by.title.code,
    reset: a.title.newpw,
    ask: a.title.parent,
    feed: w.feed,
  });
  const title = $derived(
    !saved
      ? titles[step]
      : step === "name"
        ? w.savedName
        : step === "confirm"
          ? way === "email"
            ? adds
              ? e.settings.added
              : e.settings.changed
            : adds
              ? e.settings.addedPhone
              : w.savedPhone
          : w.savedPassword,
  );
  const status = $derived(busy ? "saving" : reason ? "failed" : saved ? "saved" : checking ? "code" : "rest");
  const error = $derived(
    (
      {
        wrongpw: a.wrongpw,
        // No text goes out while phone numbers are off, and without an email there is nowhere to send a code.
        locked: !mailOnly ? a.locked : initial.email ? e.gettingIn.locked : a.many,
        short: a.short,
        easy: a.easy,
        ourname: a.ourname,
        many: a.many,
        old: words.code.tooOld,
        wrong: codeWords.wrong,
        shortph: badName,
        usedph: way === "email" ? e.settings.used : w.usedph,
        shutph: country.open ? e.noTexts(countryName(country.code, words.locale)) : w.shutph,
        own: by.own,
        invalid: w.invalid,
        badaddr: w.badaddr,
        expired: w.expired,
        noconn: a.noconn,
        "bad-phone": badName,
        "too-many": a.many,
        "not-sent": by.parentFailed,
      } as Record<string, string>
    )[reason] ?? words.common.didntSave,
  );
  const primary = $derived(
    checking
      ? words.code.check
      : step === "current"
        ? a.next
        : step === "phone" || step === "email"
          ? by.text
          : step === "forgot"
            ? phoneless
              ? e.gettingIn.text
              : a.text
            : step === "ask"
              ? by.parent
              : step === "feed"
                ? parent === "waiting"
                  ? w.cancel
                  : parent === "no"
                    ? w.again
                    : a.title.parent
                : words.cookies.save,
  );

  const controller = new AbortController();
  let lookup: AbortController | undefined;
  onDestroy(() => {
    controller.abort();
    lookup?.abort();
  });

  async function checkAddress(value: string) {
    lookup?.abort();
    suggestions = [];
    reason = "";
    available = initial.handle;
    if (!value || value === initial.handle) return;
    if (!validHandle(value) || value.includes("-")) {
      reason = "badaddr";
      return;
    }
    const request = (lookup = new AbortController());
    try {
      const result = await change("available", { handle: value }, request.signal);
      if (request.signal.aborted) return;
      if (result.outcome === "free") available = value;
      else {
        reason = result.outcome;
        suggestions = result.suggestions ?? [];
      }
    } catch {
      if (!request.signal.aborted) reason = "noconn";
    }
  }

  function show(next: Step) {
    if (busy) return;
    reason = code = password = fresh = "";
    step = next;
  }
  function back() {
    if (saved) return onback();
    if (step === "confirm") show(way);
    else if (step === "check" || step === "reset") show("forgot");
    else if (step === "ask") show("feed");
    else if (step === "forgot" || step === "phone" || step === "email")
      show(section === "phone" || section === "email" ? "current" : "password");
    else onback();
  }

  async function askParent(cancel: boolean) {
    const response = await timedFetch("/api/accounts/parent-ask", {
      method: cancel ? "DELETE" : "POST",
      headers: { "content-type": "application/json" },
      body: cancel
        ? undefined
        : JSON.stringify(way === "email" ? { country: country.code, email } : { country: country.code, phone }),
      signal: controller.signal,
    });
    if (!response.ok) {
      reason = "failed";
      return;
    }
    if (cancel) {
      parent = "none";
      return;
    }
    const { outcome } = await response.json();
    if (["texted", "waiting", "has-yes"].includes(outcome)) {
      // Their yes came meanwhile, so the page's own feed card takes this one's place.
      if (outcome === "has-yes") return location.assign("/settings/feed");
      parent = "waiting";
      step = "feed";
      phone = email = "";
    } else reason = outcome;
  }

  /** Goes on to the card an answer leads to, or says on this one what is wrong. */
  function follow({ outcome, suggestions: others }: Awaited<ReturnType<typeof change>>, action: Step) {
    if (outcome === "ok") {
      step = action === "current" ? way : "reset";
      password = code = "";
    } else if (outcome === "sent") {
      step = action === "phone" || action === "email" ? "confirm" : "check";
      code = "";
    } else if (outcome === "saved") {
      password = fresh = code = proof = "";
      saved = true;
    } else {
      reason = outcome;
      suggestions = others ?? [];
      if (reason === "expired") step = action === "reset" ? "forgot" : "current";
      if (checking) code = "";
    }
  }

  async function submit(action: Step = step) {
    if (busy) return;
    if ((action === "password" || action === "reset") && (fresh.length < 8 || fresh.length > 128)) {
      reason = "short";
      return;
    }
    if ((action === "ask" || action === "phone") && way === "phone" && !textsReach(country)) {
      reason = "shutph";
      return;
    }
    if (action === "feed" && parent !== "waiting") return show("ask");
    lookup?.abort();
    reason = "";
    busy = true;
    try {
      if (action === "feed" || action === "ask") return await askParent(action === "feed");
      const values: Record<string, string> =
        action === "name"
          ? { name, handle }
          : { country: country.code, ...(way === "email" ? { email } : { phone }), password, fresh, code, proof };
      const result = await change(action === "email" ? "phone" : action, values, controller.signal);
      if (controller.signal.aborted) return;
      if (result.proof) proof = result.proof;
      follow(result, action);
    } catch {
      reason = "noconn";
    } finally {
      busy = false;
    }
  }
</script>

{#if picking}
  <Card
    open
    lightFields
    look="solid"
    title={a.country}
    {onlanguage}
    onback={() => (picking = false)}
    onclose={() => (picking = false)}
  >
    <PickerList
      label={a.country}
      {choices}
      pageSize={12}
      onpick={value => {
        country = COUNTRIES.find(c => c.code === value)!;
        reason = textsReach(country) ? "" : "shutph";
        picking = false;
      }}
    />
  </Card>
{:else}
  <Card open lightFields look="solid" {title} onback={back} {onclose} {onlanguage}>
    <form
      inert={busy}
      novalidate
      id={formId}
      data-state={status}
      data-settings={step}
      onsubmit={event => {
        event.preventDefault();
        void submit();
      }}
    >
      {#if saved}
        <p role="status">
          {step === "name"
            ? w.page(handle)
            : step !== "confirm"
              ? w.nextPassword
              : adds
                ? e.settings.addedLine[way === "email" ? "phone" : "email"](number)
                : way === "email"
                  ? e.settings.changedLine(number)
                  : w.changedPhone(number)}
        </p>
      {:else if step === "name"}
        <TextField label={w.display} bind:value={name} most={40} />
        <AddressField
          label={a.address}
          bind:value={handle}
          taken={reason === "taken"}
          {suggestions}
          oninput={checkAddress}
          checked={available === handle && !!handle}
        />
        {#if settings.addressNote}<p data-address-note>{settings.addressNote}</p>{/if}
      {:else if step === "current"}
        <p>
          {way === "email"
            ? adds
              ? mailOnly
                ? e.settings.whyNow
                : e.settings.why
              : e.settings.whyChange
            : adds
              ? e.settings.whyNoPhone
              : w.why}
        </p>
        <PasswordField label={a.yourPassword} bind:value={password} />
      {:else if step === "phone" || step === "email" || step === "ask"}
        {#if step === "ask"}
          <p>{w.ask}</p>
          {#if !mailOnly}<TwoWays label={e.way} {ways} bind:value={way} onchange={() => (reason = "")} />{/if}
        {:else}<p>
            {step === "email"
              ? adds
                ? e.settings.none
                : e.settings.now(settings.email)
              : adds
                ? e.settings.noPhone
                : w.number(settings.ending)}
          </p>{/if}
        {#if way === "email"}
          <TextField
            label={step === "ask" ? by.parentPhone : e.settings.field}
            type="email"
            inputmode="email"
            autocomplete={step === "ask" ? "off" : "email"}
            bind:value={email}
          />
        {:else}
          <PhoneField
            label={step === "ask" ? a.parentPhone : w.newPhone}
            country={country.dialing}
            bind:value={phone}
            oncountry={() => (picking = true)}
          />
        {/if}
        {#if step !== "ask"}<p>{way === "email" ? e.settings.check : w.checkPhone}</p>{/if}
      {:else if checking}
        <p>
          {step === "confirm" ? by.sent(number) : phoneless ? e.settings.sent(settings.email) : w.sent(settings.ending)}
        </p>
        <CodeBoxes fieldsOnly label={codeWords.label} bind:value={code} />
      {:else if step === "forgot"}
        <p>{phoneless ? e.settings.forgot(settings.email) : w.forgot(settings.ending)}</p>
      {:else if step === "password" || step === "reset"}
        {#if step === "password"}<PasswordField label={w.current} bind:value={password} />{/if}
        <PasswordField fresh label={a.newPassword} bind:value={fresh} hint={a.passwordHint} />
      {:else}
        <p class="private"><Icon name="lock" size="small" />{feed.private}</p>
        <p>{feed.parent}</p>
        <div class="locked" aria-live="polite">
          <SwitchList><Switch state="locked" title={w.learn} checked={false} line={w.parent[parent]} /></SwitchList>
        </div>
      {/if}
      {#if reason && reason !== "taken"}<FieldError text={error} />{/if}
    </form>
    {#snippet actions()}
      <div class="buttons">
        {#if saved}
          <Button wide onclick={onback}>{words.common.done}</Button>
        {:else}
          <Button
            wide
            form={formId}
            type="submit"
            busyWord={checking ? words.code.checking : words.common.saving}
            state={busy ? "busy" : "rest"}
          >
            {primary}
          </Button>
          {#if (step === "password" || step === "current") && !(mailOnly && !initial.email)}
            <Button variant="link" onclick={() => show("forgot")}>{a.title.forgot}</Button>
          {:else if checking}
            <Button variant="link" onclick={() => submit(step === "confirm" ? way : "forgot")}>
              {words.code.resend}
            </Button>
          {/if}
        {/if}
      </div>
    {/snippet}
  </Card>
{/if}

<style>
  form,
  .buttons {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  form > p {
    margin: 0;
  }
  .private {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--sage);
    font-size: var(--text-sm);
  }
  .locked :global(.track) {
    opacity: 0.5;
  }
  @media (min-width: 30rem) and (orientation: landscape) and (max-height: 31.25rem) {
    .buttons:has(> :global(:nth-child(2))) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
