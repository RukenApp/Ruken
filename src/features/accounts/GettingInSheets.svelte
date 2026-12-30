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
  import TwoWays from "../../lib/ui/TwoWays.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickEmailWords } from "../../lib/words/email/index.ts";
  import { pickInviteWords } from "../../lib/words/invites/index.ts";
  import { together } from "../../lib/words/together.ts";
  import { dialedNumber, rejectedCode } from "./getting-in.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import { resolve } from "$app/paths";
  import { COUNTRIES, countriesIn, countryName, minAgeIn, regionSetsAge, textsReach } from "./countries.ts";
  import { validHandle } from "./handle.ts";
  import TermsLine from "../../lib/ui/TermsLine.svelte";

  const formId = $props.id();
  const words = getWords();
  const w = words.gettingIn;
  const e = pickEmailWords(words.locale);
  const iv = pickInviteWords(words.locale);
  type Sheet = keyof typeof w.title;
  /** What they sign in with. Both go through the same cards and the same checks. */
  type Way = "phone" | "email";
  type Part = "month" | "day" | "year" | "country" | "region";
  type Choice = { value: string; label: string; aside?: string };
  type Sample = {
    state: string;
    way?: Way;
    phone?: string;
    email?: string;
    password?: string;
    name?: string;
    handle?: string;
    suggestions?: string[];
    code?: string;
    says?: string;
  };
  let {
    start,
    country,
    region,
    signedIn,
    adult = false,
    resume,
    inviteOnly = false,
    invite,
    waiting = false,
    sample,
    onstep,
    onclose,
    ondone,
  }: {
    start: Sheet;
    country?: string | null;
    region?: string | null;
    signedIn?: boolean;
    adult?: boolean;
    resume?: string | null;
    /** Without an invite, someone who joins waits to be let in. */ inviteOnly?: boolean;
    /** What their link says: its token, or `old` for one that doesn't work any more. */ invite?: string | null;
    /** They wait already. */ waiting?: boolean;
    sample?: Sample;
    onstep?: (route: "/sign-in" | "/sign-up" | "/forgot-password", step?: Sheet) => void;
    onclose?: () => void;
    ondone?: (waits: boolean) => void;
  } = $props();

  const initial = untrack(() => sample);
  let sheet = $state<Sheet>(
    untrack(() =>
      signedIn && start === "signup" && (resume === "name" || resume === "about" || resume === "parent")
        ? resume
        : start,
    ),
  );
  let waits = $state(untrack(() => waiting));
  const invited = $derived(inviteOnly && !!invite && invite !== "old"),
    queues = $derived(inviteOnly && !invited);
  /** Opened again halfway, so whether a phone number told us where they live isn't known. */
  const cameBack = untrack(() => !!signedIn && !!resume);
  let isAdult = $state(untrack(() => adult));
  /** Whether "Use email" was pressed. It goes away with the press, so the caret moves to the box it made. */
  let toEmail = $state(false);
  const ways = [
    { value: "phone", label: e.ways.phone },
    { value: "email", label: e.ways.email },
  ] as const;
  let phone = $state(initial?.phone ?? "");
  let email = $state(initial?.email ?? "");
  let password = $state(initial?.password ?? "");
  let digits = $state(initial?.code ?? "");
  let name = $state(initial?.name ?? "");
  let handle = $state(initial?.handle ?? "");
  let suggestions = $state(initial?.suggestions ?? []);
  let month = $state(""),
    day = $state(""),
    year = $state("");
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 121 }, (_, i) => thisYear - i);
  const birthday = $derived(
    year && month && day ? w.date(words.field.months[Number(month) - 1]!, day, year) : isAdult ? w.adult : w.minor,
  );
  const visiting = untrack(() => COUNTRIES.find(c => c.code === country && (sample || c.open)));
  /** Where they live. Someone under 18 with an account can't live where only adults join, so they are only visiting. */
  let selected = $state(
    untrack(() => (visiting && !(signedIn && !adult && visiting.minAge) ? visiting : COUNTRIES[0]!)),
  );
  /** The country of a phone number that already has an account, or a parent's. It can be another one than where they are now. */
  let dial = $state(untrack(() => (sample || textsReach(selected) ? selected : COUNTRIES[0]!)));
  /** Whether they picked it. Until then it can be a stand-in, which says nothing about where they live. */
  let picked = false;
  const dials = (at: Sheet) =>
    at === "signin" || at === "forgot" || at === "newpw" || at === "parent" || at === "parentsent";
  const place = $derived(dials(sheet) ? dial : selected);
  // Where we send no texts, an email is the only way in.
  let way = $state<Way>(
    untrack(() => initial?.way ?? (selected.emailOnly || (inviteOnly && start === "signup") ? "email" : "phone")),
  );
  /** They picked a way themselves, so another card keeps it. */
  let chose = false;
  /** The words that depend on the way. */
  const by = $derived(way === "email" ? { ...w, ...e.gettingIn, title: { ...w.title, ...e.gettingIn.title } } : w);
  const codeWords = $derived(way === "email" ? { ...words.code, ...e.code } : words.code);
  let subdivision = $state(
    untrack(
      () =>
        ((country ?? selected.code) === selected.code && selected.subdivisions?.find(r => r.code === region)?.code) ||
        "",
    ),
  );
  const regions = $derived(selected.subdivisions?.map(r => ({ value: r.code, label: r.name })) ?? []);
  const asksRegion = $derived(
    sheet === "about" ? !!selected.subdivisionKind : sheet === "signup" && regionSetsAge(selected),
  );
  const minAge = $derived(minAgeIn(selected.code, subdivision));
  const places = $derived(
    countriesIn(words.locale)
      .filter(c => sheet !== "about" || c.open)
      .map(c => ({
        value: c.code,
        label: c.name,
        aside:
          sheet === "about"
            ? undefined
            : [way === "phone" && c.dialing, way === "phone" && c.emailOnly && e.emailOnly, !c.open && w.closed]
                .filter(Boolean)
                .join(" · ") || undefined,
      })),
  );
  /** What they typed for the way they picked, and how it reads back to them. */
  const typed = $derived(way === "email" ? email.trim() : phone);
  const number = $derived(way === "email" ? typed : dialedNumber(place.dialing, phone));
  /** Joining with an email asks where they live. A phone number says it. */
  const asksCountry = $derived(sheet === "signup" && way === "email");
  const picksWay = $derived(sheet === "signin" || sheet === "signup" || sheet === "forgot" || sheet === "parent");
  let picker = $state<{ part: Part; choices: Choice[] } | null>(null);
  const labels = $derived({
    month: words.field.month,
    day: words.field.day,
    year: words.field.year,
    country: asksCountry ? e.live : w.country,
    region: w[selected.subdivisionKind ?? "region"],
  });
  if (initial?.state === "yrpick")
    picker = { part: "year", choices: years.map(y => ({ value: String(y), label: String(y) })) };
  if (initial?.state === "ccpick" || initial?.state === "pickc")
    picker = { part: "country", choices: untrack(() => places) };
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
  const busy = $derived(
    $formMachine === "sending" || $challenge === "checking" || ["checking", "sending", "saving"].includes(reason),
  );
  const drawn = $derived(
    reason ||
      (sheet === "young"
        ? "too-young"
        : sheet === "nocountry"
          ? "country-closed"
          : $challenge === "checking"
            ? "checking"
            : $formMachine === "sending"
              ? sheet === "about" || sheet === "name"
                ? "saving"
                : "sending"
              : checking
                ? $challenge
                : $formMachine),
  );
  const codeState = $derived<CodeState>(
    drawn === "old"
      ? "tooOld"
      : drawn === "many"
        ? "tooMany"
        : drawn === "wrong" || drawn === "resent" || drawn === "checking"
          ? drawn
          : $challenge,
  );
  const fresh = $derived(sheet === "signup" || sheet === "newpw");
  const badName = $derived(way === "email" ? e.wrong : words.field.phoneTooShort);
  const nameError = $derived(
    reason === "badphone"
      ? badName
      : reason === "notexts"
        ? e.noTexts(countryName(place.code, words.locale))
        : reason === "nophone" && queues
          ? iv.signUp.nophone[way]
          : reason === "taken" || reason === "own" || reason === "nophone"
            ? by[reason]
            : undefined,
  );

  function list(part: Part, choices: Choice[]) {
    picker = { part, choices };
  }
  function choose(value: string) {
    switch (picker?.part) {
      case "month":
        month = value;
        break;
      case "day":
        day = value;
        break;
      case "year":
        year = value;
        break;
      case "country":
        if (dials(sheet)) {
          dial = COUNTRIES.find(c => c.code === value)!;
          picked = true;
        } else liveIn(COUNTRIES.find(c => c.code === value)!);
        break;
      case "region":
        subdivision = value;
        break;
    }
    picker = null;
    edit();
  }
  function liveIn(next: typeof selected) {
    if (selected.code !== next.code) subdivision = "";
    selected = next;
  }
  function useEmail() {
    way = "email";
    toEmail = true;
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
    if (next === "parent" || next === "name") phone = email = "";
    if (next !== "code" && !(next === "signup" && sheet === "code")) password = "";
    // The number they typed keeps its country on the next card.
    if (dials(next) && !dials(sheet)) {
      if (phone || textsReach(selected)) dial = selected;
      picked = false;
    }
    if (next === "signup" && dials(sheet) && way === "phone" && (picked || textsReach(selected))) liveIn(dial);
    // While people wait to be let in, an email surely reaches them, and a text may not.
    if (next === "signup" && inviteOnly && !chose && !phone) way = "email";
    sheet = next;
    if (next === "signin" || next === "signup" || next === "forgot")
      onstep?.(next === "signin" ? "/sign-in" : next === "signup" ? "/sign-up" : "/forgot-password");
    if (next === "name" || next === "about" || next === "parent") onstep?.("/sign-up", next);
  }
  function startWait() {
    clearInterval(timer);
    wait = 30;
    timer = setInterval(() => {
      if (--wait <= 0) clearInterval(timer);
    }, 1000);
  }
  async function changeNumber() {
    if (sheet === "parentsent") {
      const late = AbortSignal.timeout(WAIT_BUDGET_MS);
      try {
        const cancelled = await fetch("/api/accounts/parent-ask", { method: "DELETE", signal: late });
        if (!cancelled.ok) {
          reason = "failed";
          return;
        }
      } catch {
        reason = late.aborted ? "failed" : "noconn";
        return;
      }
      turn("parent");
    } else turn(sheet === "newpw" ? "forgot" : "signup");
  }
  function close() {
    request?.abort();
    onclose?.();
  }
  onDestroy(() => {
    request?.abort();
    clearInterval(timer);
  });

  async function submit(resend = false) {
    if (busy || sample || (resend && wait)) return;
    if (sheet === "signin" && reason === "locked") return turn("forgot");
    if (sheet === "signup" && reason === "taken") return turn("signin");
    if (sheet === "forgot" && reason === "nophone") return turn("signup");
    if (sheet === "young" || reason === "told") return close();
    if (sheet === "parentsent" && !resend) return ondone?.(waits);
    if (dials(sheet) && way === "phone" && !textsReach(dial)) {
      reason = sheet === "parent" || dial.emailOnly ? "notexts" : "nophone";
      return;
    }
    if (sheet === "signup" && !selected.open) return turn("nocountry");
    if (sheet === "signup" && way === "phone" && selected.emailOnly) return useEmail();
    if (sheet === "signup" && !(day && year && month)) {
      reason = "nobday";
      return;
    }
    if (sheet === "signup" && asksRegion && !subdivision) {
      reason = "noprovince";
      return;
    }
    if (!resend && fresh && (password.length < 8 || password.length > 128)) {
      reason = "short";
      return;
    }
    if (sheet === "name" && (!validHandle(handle) || handle.includes("-"))) {
      reason = "badaddr";
      return;
    }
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
    const fields = way === "email" ? { country: place.code, email } : { country: place.code, phone };
    const payload =
      step === "name"
        ? { step, name, handle }
        : step === "about"
          ? { step, country: selected.code, region: subdivision }
          : step === "nocountry"
            ? way === "email"
              ? fields
              : { country: selected.code, phone: number.replace(/[^+0-9]/g, "") }
            : step === "signup"
              ? { step, ...fields, ...(regionSetsAge(selected) && { region: subdivision }), password, day, month, year }
              : step === "signin" || step === "newpw"
                ? { step, ...fields, password, code: digits }
                : step === "code"
                  ? { step, ...fields, code: digits, ...(invited && { invite }) }
                  : { step, ...fields };
    const route = step === "nocountry" ? "country-waitlist" : step === "parent" ? "parent-ask" : "getting-in";
    const sending = (request = new AbortController());
    const { signal } = sending;
    let late = false;
    const limit = setTimeout(() => {
      late = true;
      sending.abort();
    }, WAIT_BUDGET_MS);
    try {
      if (sheet === "parentsent") {
        const cancelled = await fetch("/api/accounts/parent-ask", { method: "DELETE", signal });
        if (!cancelled.ok) throw new Error();
      }
      const response = await fetch("/api/accounts/" + route, {
        method: "POST",
        signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      // Signed out since this sheet opened, as when the answer that removed the account never came. The page then starts over.
      if (response.status === 401 && step === "about") return location.reload();
      const result = response.ok
        ? await response.json()
        : { outcome: response.status === 429 ? "many" : response.status === 400 ? "badphone" : "failed" };
      if (signal.aborted && !late) return;
      const outcome = result.told
        ? "told"
        : result.outcome === "waiting" && number === unanswered
          ? "texted"
          : result.outcome;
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
      } else
        formMachine.send(
          outcome === "locked"
            ? "locked"
            : ["signed-in", "sent", "saved", "texted", "told"].includes(outcome)
              ? "yes"
              : "wrong",
        );
      switch (outcome) {
        case "signed-in":
          ondone?.(!!result.waits);
          break;
        case "country-closed":
          turn("nocountry");
          break;
        case "too-young":
          if (step === "about" && !result.removed) reason = outcome;
          else turn("young");
          break;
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
        case "verified":
          [isAdult, waits] = [result.adult, !!result.waits];
          turn("name");
          break;
        case "saved":
          if (step === "name") turn("about");
          else if (result.adult) ondone?.(waits);
          else turn("parent");
          break;
        case "texted":
          turn("parentsent");
          if (resend) reason = "resent";
          break;
        case "taken":
          suggestions = result.suggestions ?? [];
          reason = outcome;
          break;
        case "bad-phone":
          reason = "badphone";
          break;
        case "too-many":
          reason = "many";
          break;
        case "has-yes":
          ondone?.(waits);
          break;
        case "waiting":
        case "not-sent":
          reason = "failed";
          break;
        default:
          reason = outcome;
      }
    } catch {
      if (signal.aborted && !late) return;
      if (step === "parent") unanswered = number;
      if (verify) challenge = code.create();
      else if (formMachine.can("offline")) formMachine.send(late ? "wrong" : "offline");
      reason = late ? "failed" : "noconn";
    } finally {
      clearTimeout(limit);
    }
  }

  const primary = $derived(
    {
      signin: reason === "locked" ? by.text : w.signIn,
      signup: reason === "taken" ? w.instead : by.text,
      name: w.next,
      about: isAdult ? w.done : w.next,
      parent: by.parent,
      parentsent: w.games,
      forgot: reason === "nophone" ? (queues ? iv.join : w.title.signup) : by.text,
      newpw: w.save,
      code: words.code.check,
      young: w.clips,
      nocountry: reason === "told" ? w.clips : w.tell,
    }[sheet],
  );
  const disabled = $derived(
    sheet === "signin"
      ? !typed || (!password && reason !== "locked")
      : sheet === "signup"
        ? !typed || (!password && selected.open)
        : sheet === "forgot" || sheet === "parent"
          ? !typed
          : checking
            ? digits.length !== 6 || (sheet === "newpw" && !password) || codeState === "tooMany"
            : sheet === "name"
              ? !name.trim() || !handle
              : asksRegion && !subdivision,
  );
</script>

{#snippet regionPick()}
  {@const missing = reason === "noprovince"}
  <div class="region" class:field={sheet === "signup"}>
    {labels.region}<ListPick
      label={labels.region}
      choices={regions}
      value={subdivision}
      onopen={() => list("region", regions)}
      describedby={missing ? `${formId}-region` : undefined}
    />{#if missing}<FieldError id="{formId}-region" text={w.noprovince} />{/if}
  </div>
{/snippet}

{#if picker}
  <Card
    open
    lightFields
    look="solid"
    title={labels[picker.part]}
    onlanguage={() => (language = true)}
    onclose={() => (picker = null)}
    onback={() => (picker = null)}
  >
    <div
      data-sheet={sheet}
      data-state={picker.part === "country"
        ? sheet === "about"
          ? "pickc"
          : "ccpick"
        : picker.part === "year"
          ? "yrpick"
          : "pick"}
    >
      <PickerList pageSize={12} label={labels[picker.part]} choices={picker.choices} onpick={choose} />
    </div>
  </Card>
{:else}
  {#key sheet}
    <Card
      open
      lightFields
      look="solid"
      title={reason === "told"
        ? w.told
        : sheet === "young"
          ? w.title.young(minAge)
          : sheet === "signup" && inviteOnly
            ? invited
              ? iv.signUp.invited
              : iv.join
            : by.title[sheet]}
      onclose={close}
      onlanguage={() => (language = true)}
    >
      <form
        id={formId}
        class="fields"
        novalidate
        data-sheet={sheet}
        data-way={way}
        data-picks={picksWay || undefined}
        data-state={drawn}
        inert={busy}
        oninput={edit}
        onsubmit={event => {
          event.preventDefault();
          if (!disabled) void submit();
        }}
      >
        {#if sheet === "forgot"}<p>{w.forgot}</p>{/if}
        {#if sheet === "parent"}<p>{w.ask}</p>{/if}
        {#if sheet === "signup" && queues}<p class="explain" data-queue>
            {together(invite ? iv.signUp.old : iv.only, iv.waiting[way], !invite && iv.sent)}
          </p>{/if}
        {#if picksWay}
          {@const parent = sheet === "parent"}
          <div class="way">
            <TwoWays
              label={e.way}
              {ways}
              bind:value={way}
              onchange={() => {
                toEmail = false;
                chose = true;
                edit();
              }}
            />
          </div>
          {#if way === "email"}
            <TextField
              label={parent ? by.parentPhone : words.field.email}
              labelAloud={!parent}
              type="email"
              inputmode="email"
              bind:value={email}
              autocomplete={parent ? "off" : "email"}
              placeholder={parent ? by.parentPhone : by.phoneHint}
              error={nameError}
              focusNow={toEmail}
            />
          {:else}
            <PhoneField
              label={parent ? w.parentPhone : words.field.phone}
              labelAloud={!parent}
              bind:value={phone}
              country={place.dialing}
              placeholder={parent ? w.parentPhone : w.phoneHint}
              error={nameError}
              oncountry={() => list("country", places)}
            />
          {/if}
        {/if}
        {#if checking}
          <p>{by.sent(number)}</p>
          <CodeBoxes
            fieldsOnly
            label={codeWords.label}
            wrong={codeWords.wrong}
            resent={codeWords.resent}
            bind:value={digits}
            now={codeState}
            oncomplete={sheet === "code" ? () => submit() : undefined}
          />
        {/if}
        {#if sheet === "signin" || fresh}
          <PasswordField
            label={sheet === "signin" ? w.password : sheet === "signup" ? w.pickPassword : w.newPassword}
            {fresh}
            bind:value={password}
            placeholder={fresh ? w.passwordHint : w.yourPassword}
            locked={reason === "locked"}
            error={reason === "locked" || reason === "short" || reason === "wrongpw" ? by[reason] : undefined}
          />
        {/if}
        {#if sheet === "signup"}
          <BirthdayField
            label={w.birthday}
            {years}
            bind:day
            bind:month
            bind:year
            onlist={list}
            error={reason === "nobday" ? w.nobday : undefined}
          />
          {#if asksCountry}
            <div class="region field live">
              {e.live}<ListPick
                label={e.live}
                choices={places}
                value={selected.code}
                onopen={() => list("country", places)}
              />
            </div>
          {/if}
          {#if asksRegion}{@render regionPick()}{/if}
          {#if way === "phone" && (selected.emailOnly || selected.code === "CN")}
            <p>
              {selected.emailOnly ? e.noTexts(countryName(selected.code, words.locale)) : e.texts}
              <Button variant="link" onclick={useEmail}>{e.useEmail}</Button>
            </p>
          {:else if !reason || reason === "blank"}<p class="explain">{by.hint(minAge)}</p>{/if}
        {:else if sheet === "name"}
          <TextField label={w.display} bind:value={name} most={40} />
          <AddressField
            label={w.address}
            bind:value={handle}
            taken={reason === "taken"}
            {suggestions}
            picked={reason === "picked"}
            oninput={value => {
              if (suggestions.includes(value)) reason = "picked";
            }}
          />
          {#if reason === "badaddr"}<FieldError text={w.badaddr} />{:else if reason !== "taken"}<p>{w.nameHint}</p>{/if}
        {:else if sheet === "about"}
          <p>{cameBack ? e.gettingIn.guessed : by.guessed}</p>
          <div>
            {w.country}<ListPick
              label={w.country}
              choices={places}
              value={selected.code}
              onopen={() => list("country", places)}
            />
          </div>
          {#if asksRegion}{@render regionPick()}{/if}
          <p>{w.birthday} <strong>{birthday}</strong></p>
          <p>{w.placeHint}</p>
        {:else if sheet === "parent"}<p>{w.skipHint}</p>
        {:else if sheet === "parentsent"}<p>{w.parentSent(number)}</p>
          {#if reason === "resent"}<p>{w.again}</p>{/if}
        {:else if sheet === "nocountry"}<p>{reason === "told" ? by.wait(number) : w.notOpen}</p>
        {:else if sheet === "young"}<p>{w.young}</p>{/if}
        {#if reason === "noconn" || (reason === "many" && !checking)}
          <FieldError text={w[reason]} />
        {:else if reason === "joining-closed"}<FieldError text={closed} />
        {:else if reason === "too-young" && sheet === "about"}<FieldError text={w.title.young(minAge)} />
        {:else if reason === "failed"}<FieldError text={sheet === "parent" ? by.parentFailed : w.failed} />
        {:else if reason === "badphone" && sheet === "nocountry"}<FieldError text={badName} />{/if}
      </form>
      {#snippet actions()}
        <div
          class="buttons"
          class:joining={sheet === "signup"}
          class:paired={sheet === "parent" || reason === "locked"}
          inert={busy}
        >
          {#if checking && codeState === "tooOld"}
            <Button wide onclick={() => submit(true)} state={wait ? "disabled" : "rest"}>{words.code.resend}</Button>
          {:else}
            <Button
              wide
              data-pad-first=""
              state={busy ? "busy" : disabled ? "disabled" : "rest"}
              busyWord={checking
                ? words.code.checking
                : sheet === "signin"
                  ? w.signInBusy
                  : drawn === "saving"
                    ? words.common.saving
                    : sheet === "parent"
                      ? by.parentTexting
                      : by.texting}
              form={formId}
              type="submit"
            >
              {primary}
            </Button>
          {/if}
          {#if sheet === "signin"}
            <Button variant="link" onclick={() => turn("signup")}>{queues ? iv.make : w.make}</Button>
            {#if reason !== "locked"}
              <Button variant="link" onclick={() => turn("forgot")}>{w.title.forgot}</Button>
              <a class="about" href={resolve("/(public)/about")}>{words.settings.about}</a>
            {/if}
          {:else if sheet === "signup"}
            <p><TermsLine /></p>
            {#if reason !== "taken"}<Button variant="link" onclick={() => turn("signin")}>{w.swap}</Button>{/if}
          {:else if sheet === "forgot"}<Button variant="link" onclick={() => turn("signin")}>{w.back}</Button>
          {:else if sheet === "parent"}<Button variant="quiet" onclick={() => ondone?.(waits)}>{w.skip}</Button>
          {:else if checking || sheet === "parentsent" || (sheet === "nocountry" && reason !== "told")}
            <div class="pair">
              {#if sheet === "nocountry"}<Button variant="quiet" onclick={close}>{w.clips}</Button>
              {:else if codeState !== "tooOld"}
                <Button variant="quiet" state={wait || busy ? "disabled" : "rest"} onclick={() => submit(true)}>
                  {wait ? words.code.wait(wait) : words.code.again}
                </Button>
              {/if}
              <Button variant="quiet" onclick={changeNumber}>
                {sheet === "nocountry" && way === "email" ? e.changeCountry : codeWords.changeNumber}
              </Button>
            </div>
          {/if}
        </div>
      {/snippet}
    </Card>
  {/key}
{/if}
<LanguagePicker bind:open={language} />

<style>
  .fields,
  .buttons {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .buttons {
    gap: var(--space-1);
  }
  .fields :global(.under:not(:has(*))) {
    display: none;
  }
  :global(.card.typing) .fields:has(:global(input:focus)) > :global(:not(:has(input:focus))) {
    display: none;
  }
  :global(.card.typing) .buttons > :global(:not(:first-child)) {
    display: none;
  }
  .buttons p,
  .fields p {
    color: var(--sage);
    margin: 0;
    font-size: var(--text-sm);
    line-height: var(--line-text);
  }
  .buttons p {
    text-align: center;
  }
  .buttons p :global(.button),
  .fields p :global(.button) {
    display: inline;
    padding: 0;
    font-size: inherit;
    min-height: 0;
    text-decoration: underline;
  }
  .about {
    display: grid;
    place-items: center;
    min-height: var(--target-small);
    grid-column: 1 / -1;
  }
  p :global(a),
  a,
  strong {
    color: var(--chalk);
  }
  /* Beside the phone number and the birthday, it looks as they do. */
  .region.field {
    display: grid;
    gap: var(--space-2);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
  }
  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }
  :global(dialog.card:has([data-sheet]) .actions) {
    position: static;
  }
  :global(dialog.card:has([data-sheet])) {
    scroll-padding-block: var(--space-3);
  }
  :global(dialog.card:has([data-sheet]) .top) {
    flex: none;
  }
  .buttons :global(.main:disabled) {
    background: var(--pay);
    opacity: 0.8;
  }
  @media (max-width: 37.5rem) and (orientation: portrait) {
    /* The globe alone shares the top row with the title, so the main button stays in view. */
    :global(dialog.card:has(:is([data-sheet="signin"], [data-sheet="signup"])) .top) {
      flex-wrap: nowrap;
    }
    :global(dialog.card:has(:is([data-sheet="signin"], [data-sheet="signup"])) .title) {
      order: -1;
      flex: 1 1 auto;
    }
    :global(dialog.card:has(:is([data-sheet="signin"], [data-sheet="signup"])) .lang .word) {
      display: none;
    }
    :global(dialog.card:has([data-sheet="signup"])) {
      max-height: calc(100dvh - var(--space-2) - var(--window-top));
    }
    :global(dialog.card:has([data-sheet="signup"]) .title) {
      font-size: var(--text-lg);
    }
    :global(dialog.card:has([data-sheet])) {
      gap: var(--space-2);
    }
    .fields {
      gap: var(--space-2);
    }
    .buttons p {
      font-size: var(--text-xs);
    }
    .fields :global(.three) {
      grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, 1.2fr);
    }
    /* "Day" is a longer word elsewhere. */
    .fields :global(.three:not(:lang(en))) {
      grid-template-columns: minmax(0, 1.5fr) minmax(max-content, 1fr) minmax(0, 1.2fr);
    }
    .fields :global(.three > :first-child) {
      grid-column: auto;
    }
    .fields :global(.rk-pick) {
      padding-inline: var(--space-2);
      gap: var(--space-1);
    }
  }
  /* Joining with an email has one box more. */
  @media (max-width: 37.5rem) and (max-height: 43.75rem) and (orientation: portrait) {
    :global(dialog.card:has([data-sheet="signup"][data-way="email"])) {
      --target: var(--target-small);
      padding-block: var(--space-2);
    }
    :global(dialog.card:has([data-sheet="signup"][data-way="email"]) .actions) {
      padding: 0;
      margin: 0;
    }
    .fields[data-sheet="signup"][data-way="email"] :global(.field) {
      gap: var(--space-1);
    }
    .fields[data-sheet="signup"][data-way="email"] :global(legend) {
      margin-bottom: var(--space-1);
    }
  }
  @media (max-height: 35rem) and (orientation: portrait), (max-height: 31.25rem) and (orientation: landscape) {
    :global(dialog.card:has([data-sheet])) {
      --target: var(--target-small);
      --field-height-phone: var(--target-small);
      --field-height: var(--target-small);
      gap: var(--space-2);
      padding-block: var(--space-2);
    }
    :global(dialog.card:has([data-sheet]) .actions) {
      padding: 0;
      margin: 0;
    }
    .fields :global(.field) {
      gap: var(--space-1);
    }
    .fields :global(legend) {
      margin-bottom: var(--space-1);
    }
    .fields .explain:not([data-queue]) {
      display: none;
    }
    .fields [data-queue] {
      font-size: var(--text-xs);
      line-height: var(--line-tight);
    }
  }
  @media (max-height: 31.25rem) and (orientation: landscape) {
    /* The switch sits in the top row, left of the round buttons, and each box shows its label so that pairs line up. */
    .way {
      position: absolute;
      top: var(--space-2);
      right: calc(var(--target) + var(--space-7));
      width: var(--ways-width);
    }
    :global(dialog.card:has([data-picks]) .lang) {
      order: -1;
    }
    :global(dialog.card:has([data-picks]) .lang .word) {
      display: none;
    }
    :global(dialog.card:has([data-picks]) .top) {
      min-height: calc(var(--target-small) + 2 * var(--space-1));
    }
    :global(dialog.card:has([data-picks]) .title) {
      padding-right: calc(var(--ways-width) + var(--space-2));
    }
    :global(dialog.card:has([data-sheet="forgot"]) .title) {
      font-size: var(--text-lg);
    }
    .fields :global(.label.aloud) {
      position: static;
      width: auto;
      height: auto;
      overflow: visible;
      clip-path: none;
    }
    .fields {
      align-items: start;
    }
    .fields,
    .buttons {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-2);
    }
    .fields > p,
    .fields > :global(fieldset),
    .buttons > :global(:first-child),
    .buttons > :global(:only-child),
    .pair {
      grid-column: 1 / -1;
    }
    .fields[data-sheet="signup"][data-way="email"] {
      grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
    }
    .fields[data-sheet="signup"][data-way="email"] > :global(fieldset) {
      grid-column: 1;
    }
    .fields[data-way="email"] :global(.rk-pick) {
      padding-inline: var(--space-2);
      gap: var(--space-1);
    }
    :global(dialog.card:has([data-sheet="signup"])) {
      gap: var(--space-1);
    }
    .joining {
      row-gap: var(--space-1);
    }
    .paired > :global(:first-child),
    .joining > :global(:first-child) {
      grid-column: 1;
    }
    .joining p {
      grid-column: 1 / -1;
      grid-row: 2;
      font-size: var(--text-xs);
    }
    .buttons :global(.link) {
      font-size: var(--text-md);
    }
    .fields[data-sheet="code"],
    .fields[data-sheet="parent"],
    .fields[data-sheet="forgot"] {
      grid-template-columns: 1fr;
    }
  }
  @media (max-height: 22rem) and (orientation: landscape) {
    :global(dialog.card:has(:is([data-sheet="signup"], [data-sheet="parent"]))) {
      padding-block: var(--space-1);
    }
    .fields[data-sheet="parent"] p {
      line-height: var(--line-tight);
    }
  }
  @media (max-height: 35rem) and (orientation: portrait) {
    :global(dialog.card:has([data-sheet="parent"])),
    .fields[data-sheet="parent"] {
      gap: var(--space-1);
    }
    .fields[data-sheet="parent"] p {
      line-height: var(--line-tight);
    }
  }
</style>
