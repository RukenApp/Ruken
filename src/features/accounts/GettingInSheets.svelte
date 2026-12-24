<!-- Xbox Game Pass account card over Instagram Reels. -->
<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import { form } from "../../lib/machines/form.ts";
  import { code, type CodeState } from "../../lib/machines/code.ts";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import AddressField from "../../lib/ui/AddressField.svelte";
  import BirthdayField from "../../lib/ui/BirthdayField.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import CodeBoxes from "../../lib/ui/CodeBoxes.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import ListPick from "../../lib/ui/ListPick.svelte";
  import PasswordField from "../../lib/ui/PasswordField.svelte";
  import PhoneField from "../../lib/ui/PhoneField.svelte";
  import PickerList from "../../lib/ui/PickerList.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { dialedNumber, rejectedCode } from "./getting-in.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import { resolve } from "$app/paths";
  import { COUNTRIES, minAgeIn, regionSetsAge } from "./countries.ts";
  import { validHandle } from "./handle.ts";

  const formId = $props.id();
  const words = getWords();
  const w = words.gettingIn;
  type Sheet = keyof typeof w.title;
  type Part = "month" | "day" | "year" | "country" | "region";
  type Choice = { value: string; label: string; aside?: string };
  type Sample = { state: string; phone?: string; password?: string; name?: string; handle?: string; suggestions?: string[]; code?: string; says?: string };
  let { start, country, region, signedIn, adult = false, resume, sample, onstep, onclose, ondone }: {
    start: Sheet; country?: string | null; region?: string | null; signedIn?: boolean; adult?: boolean;
    resume?: string | null; sample?: Sample;
    onstep?: (route: "/sign-in" | "/sign-up" | "/forgot-password", step?: Sheet) => void;
    onclose?: () => void; ondone?: () => void;
  } = $props();

  const initial = untrack(() => sample);
  let sheet = $state<Sheet>(untrack(() => signedIn && start === "signup" &&
    (resume === "name" || resume === "about" || resume === "parent") ? resume : start));
  let isAdult = $state(untrack(() => adult));
  let phone = $state(initial?.phone ?? "");
  let password = $state(initial?.password ?? "");
  let digits = $state(initial?.code ?? "");
  let name = $state(initial?.name ?? "");
  let handle = $state(initial?.handle ?? "");
  let suggestions = $state(initial?.suggestions ?? []);
  let month = $state(""), day = $state(""), year = $state("");
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 121 }, (_, i) => thisYear - i);
  const birthday = $derived(year && month && day ? w.date(words.field.months[Number(month) - 1]!, day, year) : isAdult ? w.adult : w.minor);
  let selected = $state(untrack(() => COUNTRIES.find(c => c.code === country && (sample || c.open)) ?? COUNTRIES[0]!));
  let subdivision = $state(untrack(() => selected.subdivisions?.find(r => r.code === region)?.code ?? ""));
  const regions = $derived(selected.subdivisions?.map(r => ({ value: r.code, label: r.name })) ?? []);
  const asksRegion = $derived(sheet === "about" ? !!selected.subdivisionKind : sheet === "signup" && regionSetsAge(selected));
  const minAge = $derived(minAgeIn(selected.code, subdivision));
  const places = $derived(COUNTRIES.filter(c => sheet !== "about" || c.open).map(c => ({
    value: c.code, label: c.name, aside: sheet === "about" ? undefined : c.open ? c.dialing : c.dialing + " · " + w.closed,
  })));
  const number = $derived(dialedNumber(selected.dialing, phone));
  let picker = $state<{ part: Part; choices: Choice[] } | null>(null);
  const labels = $derived({ month: words.field.month, day: words.field.day, year: words.field.year,
    country: w.country, region: w[selected.subdivisionKind ?? "region"] });
  if (initial?.state === "yrpick") picker = { part: "year", choices: years.map(y => ({ value: String(y), label: String(y) })) };
  if (initial?.state === "ccpick" || initial?.state === "pickc") picker = { part: "country", choices: untrack(() => places) };
  if (initial?.state === "pick") picker = { part: "region", choices: untrack(() => regions) };
  let language = $state(false);
  let reason = $state(initial?.state ?? "");
  /** Why nobody can join now, in the words the server sent. */
  let closed = $state(initial?.says ?? "");
  let formMachine = $state.raw(form.create());
  let challenge = $state.raw(code.create());
  let wait = $state(0);
  let tries = 0;
  let timer: ReturnType<typeof setInterval>;
  let request: AbortController | undefined;
  /** The number a parent's text was asked for when no answer came. The text may have gone. */
  let unanswered = "";
  const checking = $derived(sheet === "code" || sheet === "newpw");
  const busy = $derived($formMachine === "sending" || $challenge === "checking" || ["checking","sending","saving"].includes(reason));
  const drawn = $derived(reason || (sheet === "young" ? "too-young" : sheet === "nocountry" ? "country-closed" :
    $challenge === "checking" ? "checking" : $formMachine === "sending" ? (sheet === "about" || sheet === "name" ? "saving" : "sending") :
    checking ? $challenge : $formMachine));
  const codeState = $derived<CodeState>(drawn === "old" ? "tooOld" : drawn === "many" ? "tooMany" :
    drawn === "wrong" || drawn === "resent" || drawn === "checking" ? drawn : $challenge);
  const fresh = $derived(sheet === "signup" || sheet === "newpw");
  const phoneError = $derived(reason === "badphone" ? words.field.phoneTooShort :
    reason === "taken" || reason === "own" || reason === "nophone" ? w[reason] : undefined);

  function list(part: Part, choices: Choice[]) {
    picker = { part, choices };
  }
  function choose(value: string) {
    switch (picker?.part) {
      case "month": month = value; break;
      case "day": day = value; break;
      case "year": year = value; break;
      case "country":
        if (selected.code !== value) subdivision = "";
        selected = COUNTRIES.find(c => c.code === value)!;
        break;
      case "region": subdivision = value; break;
    }
    picker = null;
    edit();
  }
  function edit() {
    if (busy) return;
    reason = "";
    if (formMachine.state !== "typing") formMachine = form.create("typing");
  }
  function turn(next: Sheet) {
    clearInterval(timer);
    wait = 0;
    reason = digits = "";
    tries = 0;
    formMachine = form.create();
    challenge = code.create();
    if (next === "parent" || next === "name") phone = "";
    if (next !== "code" && !(next === "signup" && sheet === "code")) password = "";
    sheet = next;
    if (next === "signin" || next === "signup" || next === "forgot")
      onstep?.(next === "signin" ? "/sign-in" : next === "signup" ? "/sign-up" : "/forgot-password");
    if (next === "name" || next === "about" || next === "parent") onstep?.("/sign-up", next);
  }
  function startWait() {
    clearInterval(timer);
    wait = 30;
    timer = setInterval(() => { if (--wait <= 0) clearInterval(timer); }, 1000);
  }
  async function changeNumber() {
    if (sheet === "parentsent") {
      const late = AbortSignal.timeout(WAIT_BUDGET_MS);
      try {
        const cancelled = await fetch("/api/accounts/parent-ask", { method: "DELETE", signal: late });
        if (!cancelled.ok) { reason = "failed"; return; }
      } catch { reason = late.aborted ? "failed" : "noconn"; return; }
      turn("parent");
    } else turn(sheet === "newpw" ? "forgot" : "signup");
  }
  function close() {
    request?.abort();
    onclose?.();
  }
  onDestroy(() => { request?.abort(); clearInterval(timer); });

  async function submit(resend = false) {
    if (busy || sample || (resend && wait)) return;
    if (sheet === "signin" && reason === "locked") return turn("forgot");
    if (sheet === "signup" && reason === "taken") return turn("signin");
    if (sheet === "forgot" && reason === "nophone") return turn("signup");
    if (sheet === "young" || reason === "told") return close();
    if (sheet === "parentsent" && !resend) return ondone?.();
    if ((sheet === "signin" || sheet === "forgot") && !selected.open) { reason = "nophone"; return; }
    if (sheet === "signup" && !selected.open) return turn("nocountry");
    if (sheet === "signup" && !(day && year && month)) { reason = "nobday"; return; }
    if (sheet === "signup" && asksRegion && !subdivision) { reason = "noprovince"; return; }
    if (!resend && fresh && (password.length < 8 || password.length > 128)) { reason = "short"; return; }
    if (sheet === "name" && (!validHandle(handle) || handle.includes("-"))) { reason = "badaddr"; return; }
    const step = resend ? (sheet === "newpw" ? "forgot" : sheet === "code" ? "signup" : "parent") : sheet;
    const verify = checking && !resend;
    if (verify && (!challenge.can("check") || digits.length !== 6)) return;
    reason = "";
    if (verify) challenge.send("check");
    else {
      if (formMachine.can("type")) formMachine.send("type");
      if (formMachine.can("complete")) formMachine.send("complete");
      formMachine.send(formMachine.can("retry") ? "retry" : "send");
    }
    const fields = { country: selected.code, phone };
    const payload = step === "name" ? { step, name, handle } :
      step === "about" ? { step, country: selected.code, region: subdivision } :
      step === "nocountry" ? { country: selected.code, phone: number.replace(/[^+0-9]/g, "") } :
      step === "signup" ? { step, ...fields, ...(regionSetsAge(selected) && { region: subdivision }), password, day, month, year } :
      step === "signin" || step === "newpw" ? { step, ...fields, password, code: digits } :
      step === "code" ? { step, ...fields, code: digits } : { step, ...fields };
    const route = step === "nocountry" ? "country-waitlist" : step === "parent" ? "parent-ask" : "getting-in";
    const sending = request = new AbortController();
    const { signal } = sending;
    let late = false;
    const limit = setTimeout(() => { late = true; sending.abort(); }, WAIT_BUDGET_MS);
    try {
      if (sheet === "parentsent") {
        const cancelled = await fetch("/api/accounts/parent-ask", { method: "DELETE", signal });
        if (!cancelled.ok) throw new Error();
      }
      const response = await fetch("/api/accounts/" + route, { method: "POST", signal,
        headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      // Signed out since this sheet opened, as when the answer that removed the account never came. The page then starts over.
      if (response.status === 401 && step === "about") return location.reload();
      const result = response.ok ? await response.json() : { outcome: response.status === 429 ? "many" : response.status === 400 ? "badphone" : "failed" };
      if (signal.aborted && !late) return;
      const outcome = result.told ? "told" : result.outcome === "waiting" && number === unanswered ? "texted" : result.outcome;
      if (outcome === "joining-closed") {
        if (verify) challenge = code.create();
        else formMachine.send("wrong");
        [reason, closed] = [outcome, result.says];
        return;
      }
      if (verify) {
        if (outcome === "verified" || outcome === "signed-in") challenge.send("right");
        else {
          ({ challenge, digits, reason, tries } = rejectedCode(challenge, digits, tries, outcome));
          return;
        }
      } else formMachine.send(outcome === "locked" ? "locked" :
        ["signed-in","sent","saved","texted","told"].includes(outcome) ? "yes" : "wrong");
      switch (outcome) {
        case "signed-in": ondone?.(); break;
        case "country-closed": turn("nocountry"); break;
        case "too-young": if (step === "about" && !result.removed) reason = outcome; else turn("young"); break;
        case "sent":
          if (resend) {
            digits = "";
            tries = 0;
            challenge = code.create();
            challenge.send("resend");
            formMachine = form.create();
          } else turn(step === "signup" ? "code" : "newpw");
          startWait();
          break;
        case "verified": isAdult = result.adult; turn("name"); break;
        case "saved":
          if (step === "name") turn("about");
          else if (result.adult) ondone?.();
          else turn("parent");
          break;
        case "texted": turn("parentsent"); if (resend) reason = "resent"; break;
        case "taken": suggestions = result.suggestions ?? []; reason = outcome; break;
        case "bad-phone": reason = "badphone"; break;
        case "too-many": reason = "many"; break;
        case "has-yes": ondone?.(); break;
        case "waiting":
        case "not-sent": reason = "failed"; break;
        default: reason = outcome;
      }
    } catch {
      if (signal.aborted && !late) return;
      if (step === "parent") unanswered = number;
      if (verify) challenge = code.create();
      else if (formMachine.can("offline")) formMachine.send(late ? "wrong" : "offline");
      reason = late ? "failed" : "noconn";
    } finally { clearTimeout(limit); }
  }

  const primary = $derived({
    signin: reason === "locked" ? w.text : w.signIn, signup: reason === "taken" ? w.instead : w.text,
    name: w.next, about: isAdult ? w.done : w.next, parent: w.parent, parentsent: w.games,
    forgot: reason === "nophone" ? w.title.signup : w.text, newpw: w.save, code: words.code.check,
    young: w.clips, nocountry: reason === "told" ? w.clips : w.tell,
  }[sheet]);
  const disabled = $derived(sheet === "signin" ? !phone || (!password && reason !== "locked") :
    sheet === "signup" ? !phone || (!password && selected.open) :
    sheet === "forgot" || sheet === "parent" ? !phone :
    checking ? digits.length !== 6 || (sheet === "newpw" && !password) || codeState === "tooMany" :
    sheet === "name" ? !name.trim() || !handle : asksRegion && !subdivision);
</script>

{#snippet regionPick()}
  {@const missing = reason === "noprovince"}
  <div class="region" class:field={sheet === "signup"}>{labels.region}<ListPick label={labels.region} choices={regions} value={subdivision} onopen={() => list("region", regions)}
    describedby={missing ? `${formId}-region` : undefined} />{#if missing}<FieldError id="{formId}-region" text={w.noprovince} />{/if}</div>
{/snippet}

{#if picker}
  <Card open look="solid" title={labels[picker.part]} onlanguage={() => (language = true)} onclose={() => (picker = null)} onback={() => (picker = null)}>
    <div data-sheet={sheet} data-state={picker.part === "country" ? (sheet === "about" ? "pickc" : "ccpick") : picker.part === "year" ? "yrpick" : "pick"}>
      <PickerList pageSize={12} label={labels[picker.part]} choices={picker.choices} onpick={choose} />
    </div>
  </Card>
{:else}
  {#key sheet}
    <Card open look="solid" title={reason === "told" ? w.told : sheet === "young" ? w.title.young(minAge) : w.title[sheet]} onclose={close} onlanguage={() => (language = true)}>
      <form id={formId} class="fields" data-sheet={sheet} data-state={drawn} inert={busy} oninput={edit}
        onsubmit={(event) => { event.preventDefault(); if (!disabled) void submit(); }}>
        {#if sheet === "forgot"}<p>{w.forgot}</p>{/if}
        {#if sheet === "parent"}<p>{w.ask}</p>{/if}
        {#if ["signin","signup","forgot","parent"].includes(sheet)}
          <PhoneField label={sheet === "parent" ? w.parentPhone : words.field.phone} bind:value={phone}
            country={selected.dialing} placeholder={w.phoneHint} error={phoneError} oncountry={() => list("country", places)} />
        {/if}
        {#if checking}
          <p>{w.sent(number)}</p>
          <CodeBoxes fieldsOnly bind:value={digits} now={codeState} oncomplete={sheet === "code" ? () => submit() : undefined} />
        {/if}
        {#if sheet === "signin" || fresh}
          <PasswordField label={sheet === "signin" ? w.password : sheet === "signup" ? w.pickPassword : w.newPassword}
            {fresh} bind:value={password} placeholder={fresh ? w.passwordHint : w.yourPassword}
            locked={reason === "locked"} error={reason === "locked" || reason === "short" || reason === "wrongpw" ? w[reason] : undefined} />
        {/if}
        {#if sheet === "signup"}
          <BirthdayField label={w.birthday} {years} bind:day bind:month bind:year onlist={list} error={reason === "nobday" ? w.nobday : undefined} />
          {#if asksRegion}{@render regionPick()}{/if}
          {#if !reason || reason === "blank"}<p class="explain">{w.hint(minAge)}</p>{/if}
        {:else if sheet === "name"}
          <TextField label={w.display} bind:value={name} most={40} />
          <AddressField label={w.address} bind:value={handle} taken={reason === "taken"} {suggestions}
            picked={reason === "picked"} oninput={(value) => { if (suggestions.includes(value)) reason = "picked"; }} />
          {#if reason === "badaddr"}<FieldError text={w.badaddr} />{:else if reason !== "taken"}<p>{w.nameHint}</p>{/if}
        {:else if sheet === "about"}
          <p>{w.guessed}</p>
          <div>{w.country}<ListPick label={w.country} choices={places} value={selected.code} onopen={() => list("country", places)} /></div>
          {#if asksRegion}{@render regionPick()}{/if}
          <p>{w.birthday} <strong>{birthday}</strong></p><p>{w.placeHint}</p>
        {:else if sheet === "parent"}<p>{w.skipHint}</p>
        {:else if sheet === "parentsent"}<p>{w.parentSent(number)}</p>{#if reason === "resent"}<p>{w.again}</p>{/if}
        {:else if sheet === "nocountry"}<p>{reason === "told" ? w.wait(number) : w.notOpen}</p>
        {:else if sheet === "young"}<p>{w.young}</p>{/if}
        {#if reason === "noconn" || (reason === "many" && !checking)}
          <FieldError text={w[reason]} />
        {:else if reason === "joining-closed"}<FieldError text={closed} />
        {:else if reason === "too-young" && sheet === "about"}<FieldError text={w.title.young(minAge)} />
        {:else if reason === "failed"}<FieldError text={sheet === "parent" ? w.parentFailed : w.failed} />
        {:else if reason === "badphone" && sheet === "nocountry"}<FieldError text={words.field.phoneTooShort} />{/if}
      </form>
      {#snippet actions()}
        <div class="buttons" class:joining={sheet === "signup"} class:paired={sheet === "parent" || reason === "locked"} inert={busy}>
          {#if checking && codeState === "tooOld"}
            <Button wide onclick={() => submit(true)} state={wait ? "disabled" : "rest"}>{words.code.resend}</Button>
          {:else}
            <Button wide data-pad-first="" state={busy ? "busy" : disabled ? "disabled" : "rest"}
              busyWord={checking ? words.code.checking : sheet === "signin" ? w.signInBusy : drawn === "saving" ? words.common.saving : w.texting}
              form={formId} type="submit">{primary}</Button>
          {/if}
          {#if sheet === "signin"}
            <Button variant="link" onclick={() => turn("signup")}>{w.make}</Button>
            {#if reason !== "locked"}
              <Button variant="link" onclick={() => turn("forgot")}>{w.title.forgot}</Button>
              <a class="about" href={resolve("/(public)/about")}>{words.settings.about}</a>
            {/if}
          {:else if sheet === "signup"}
            <p>{w.terms} <a href={resolve("/(public)/terms")} target="_blank" rel="noopener">{w.termsLink}</a> {w.and} <a href={resolve("/(public)/privacy")} target="_blank" rel="noopener">{w.privacy}</a>.</p>
            {#if reason !== "taken"}<Button variant="link" onclick={() => turn("signin")}>{w.swap}</Button>{/if}
          {:else if sheet === "forgot"}<Button variant="link" onclick={() => turn("signin")}>{w.back}</Button>
          {:else if sheet === "parent"}<Button variant="quiet" onclick={ondone}>{w.skip}</Button>
          {:else if checking || sheet === "parentsent" || (sheet === "nocountry" && reason !== "told")}
            <div class="pair">
              {#if sheet === "nocountry"}<Button variant="quiet" onclick={close}>{w.clips}</Button>
              {:else if codeState !== "tooOld"}
                <Button variant="quiet" state={wait || busy ? "disabled" : "rest"} onclick={() => submit(true)}>{wait ? words.code.wait(wait) : words.code.again}</Button>
              {/if}
              <Button variant="quiet" onclick={changeNumber}>{words.code.changeNumber}</Button>
            </div>
          {/if}
        </div>
      {/snippet}
    </Card>
  {/key}
{/if}
<LanguagePicker bind:open={language} />

<style>
  .fields, .buttons { display: grid; gap: var(--space-3); min-width: 0; }
  .buttons { gap: var(--space-1); }
  :global(.card.typing) .fields:has(:global(input:focus)) > :global(:not(:has(input:focus))) { display: none; }
  :global(.card.typing) .buttons > :global(:not(:first-child)) { display: none; }
  .buttons p, .fields p { color: var(--sage); margin: 0; font-size: var(--text-sm); line-height: var(--line-text); }
  .buttons p { text-align: center; }
  .buttons p :global(.button) { display: inline; padding: 0; font-size: inherit; min-height: 0; text-decoration: underline; }
  .about { display: grid; place-items: center; min-height: var(--target-small); grid-column: 1 / -1; }
  a, strong { color: var(--chalk); }
  /* Beside the phone number and the birthday, it looks as they do. */
  .region.field { display: grid; gap: var(--space-2); font: var(--weight-strong) var(--text-md) / 1 var(--font-text); }
  .pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-2); }
  :global(dialog.card:has([data-sheet]) .actions) { position: static; }
  :global(dialog.card:has([data-sheet])) { scroll-padding-block: var(--space-3); }
  :global(dialog.card:has([data-sheet]) .top) { flex: none; }
  .buttons :global(.main:disabled) { background: var(--pay); opacity: 0.8; }
  @media (max-width: 37.5rem) and (orientation: portrait) {
    :global(dialog.card:has([data-sheet])) { gap: var(--space-2); }
    .fields { gap: var(--space-2); }
    .buttons p { font-size: var(--text-xs); }
    .fields :global(.three) { grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, 1.2fr); }
    .fields :global(.three > :first-child) { grid-column: auto; }
    .fields :global(.rk-pick) { padding-inline: var(--space-2); gap: var(--space-1); }
  }
  @media (max-height: 35rem) and (orientation: portrait), (max-height: 31.25rem) and (orientation: landscape) {
    :global(dialog.card:has([data-sheet])) {
      --target: var(--target-small);
      --field-height-phone: var(--target-small);
      --field-height: var(--target-small);
      gap: var(--space-2);
      padding-block: var(--space-2);
    }
    :global(dialog.card:has([data-sheet]) .actions) { padding: 0; margin: 0; }
    .fields :global(.field) { gap: var(--space-1); }
    .fields :global(legend) { margin-bottom: var(--space-1); }
    .fields .explain { display: none; }
  }
  @media (max-height: 31.25rem) and (orientation: landscape) {
    .fields { align-items: start; }
    .fields, .buttons { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-2); }
    .fields > p, .fields > :global(fieldset), .buttons > :global(:first-child), .buttons > :global(:only-child), .pair { grid-column: 1 / -1; }
    :global(dialog.card:has([data-sheet="signup"])) { gap: var(--space-1); }
    .joining { row-gap: var(--space-1); }
    .paired > :global(:first-child), .joining > :global(:first-child) { grid-column: 1; }
    .joining p { grid-column: 1 / -1; grid-row: 2; font-size: var(--text-xs); }
    .buttons :global(.link) { font-size: var(--text-md); }
    .fields[data-sheet="code"], .fields[data-sheet="parent"], .fields[data-sheet="forgot"] { grid-template-columns: 1fr; }
  }
  @media (max-height: 22rem) and (orientation: landscape) {
    .fields[data-sheet="parent"] p { line-height: var(--line-tight); }
  }
</style>
