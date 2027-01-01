<!-- Xbox Game Pass account card over Instagram Reels. -->
<script lang="ts">
  import { getContext, onDestroy, untrack } from "svelte";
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
  import { hides } from "../../lib/ui/hides.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickEmailWords } from "../../lib/words/email/index.ts";
  import { pickInviteWords } from "../../lib/words/invites/index.ts";
  import { together } from "../../lib/words/together.ts";
  import {
    dialedNumber,
    dials,
    formAfter,
    missingIn,
    outcomeOf,
    payloadOf,
    reasonOf,
    rejectedCode,
    routeOf,
    stepOf,
    type Filled,
    type Outcome,
    type Sheet,
    type Way,
  } from "./getting-in.ts";
  import { FRAME, type FrameContext } from "../shell/connection.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import { resolve } from "$app/paths";
  import { ADULT_AGE } from "../../lib/account-rules.ts";
  import { COUNTRIES, countriesIn, countryName, minAgeIn, regionSetsAge, textsReach } from "./countries.ts";
  import TermsLine from "../../lib/ui/TermsLine.svelte";

  const formId = $props.id();
  const frame = getContext<FrameContext | undefined>(FRAME);
  const words = getWords();
  const w = words.gettingIn;
  const e = pickEmailWords(words.locale);
  const iv = pickInviteWords(words.locale);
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
    adultsOnly = false,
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
    /** Nobody under 18 can join, wherever they live. */ adultsOnly?: boolean;
    /** What their link says: its token, or `old` for one that doesn't work any more. */ invite?: string | null;
    /** They wait already. */ waiting?: boolean;
    sample?: Sample;
    onstep?: (route: "/sign-in" | "/sign-up" | "/forgot-password", step?: Sheet) => void;
    onclose?: () => void;
    /** `addsEmail`: they have no email here yet, and need one from now on. */ ondone?: (
      waits: boolean,
      addsEmail?: boolean,
    ) => void;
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
  /** Phone sign-in is off, so every card asks for an email. Only signing in still takes a number, from someone who joined with one. */
  const mailOnly = hides("phone");
  /** Whether someone from a country that isn't open can leave an address. Without it the card only leads back to the clips. */
  const tells = !hides("waiting");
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
  const place = $derived(dials(sheet) ? dial : selected);
  // Where we send no texts, an email is the only way in.
  let way = $state<Way>(
    untrack(
      () => initial?.way ?? (mailOnly || selected.emailOnly || (inviteOnly && start === "signup") ? "email" : "phone"),
    ),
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
    sheet === "about" ? !!selected.subdivisionKind : sheet === "signup" && !adultsOnly && regionSetsAge(selected),
  );
  const minAge = $derived(adultsOnly ? ADULT_AGE : minAgeIn(selected.code, subdivision));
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
  /** Their number gets no code, so nothing but time opens it again. */
  const shut = $derived(mailOnly && way === "phone");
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
  /** No answer came to a code. It may have been right, which uses it up. */
  let codeLost = false;
  const checking = $derived(sheet === "code" || sheet === "newpw");
  /** Nothing goes to an email that no account uses, so this card never says that it did. */
  const maybe = $derived(sheet === "newpw" && way === "email");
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
  function usePhone() {
    way = "phone";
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
    codeLost = false;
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
    if (mailOnly) way = "email";
    // While people wait to be let in, an email surely reaches them, and a text may not.
    if (next === "signup" && inviteOnly && !chose && !phone) way = "email";
    sheet = next;
    if (next === "signin") onstep?.("/sign-in");
    else if (next === "signup") onstep?.("/sign-up");
    else if (next === "forgot") onstep?.("/forgot-password");
    else if (next === "name" || next === "about" || next === "parent") onstep?.("/sign-up", next);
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

  /** The button of a card that has nothing to send: it leads to another card, or out. True when it did. */
  function leads(resend: boolean) {
    if (sheet === "signin" && reason === "locked" && !shut) turn("forgot");
    else if (sheet === "signup" && reason === "taken") turn("signin");
    else if (sheet === "forgot" && reason === "nophone") turn("signup");
    else if (sheet === "young" || reason === "told" || (sheet === "nocountry" && !tells)) close();
    else if (sheet === "parentsent" && !resend) ondone?.(waits);
    else if (sheet === "signup" && !selected.open) turn("nocountry");
    else if (sheet === "signup" && way === "phone" && selected.emailOnly) useEmail();
    else return false;
    return true;
  }
  /** Moves the machine of what is sent: a code's own, or the form's. */
  function begin(verify: boolean) {
    if (verify) {
      challenge.send("check");
      return;
    }
    if (formMachine.can("type")) formMachine.send("type");
    if (formMachine.can("complete")) formMachine.send("complete");
    formMachine.send(formMachine.can("retry") ? "retry" : "send");
  }
  const post = (step: Sheet, filled: Filled, signal: AbortSignal) =>
    fetch(routeOf(step), {
      method: "POST",
      signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payloadOf(step, filled)),
    });
  /** The code can have done its work the time before, and then the password they just picked opens the account. */
  async function usedBefore(heard: Outcome, step: Sheet, filled: Filled, signal: AbortSignal): Promise<Outcome> {
    if (!codeLost || heard.outcome !== "old") return heard;
    const opened = await outcomeOf(await post("signin", filled, signal), false);
    if (opened.outcome !== "signed-in") return heard;
    if (step !== "code") return opened;
    // Whether they are an adult only words a button here: the server decides it.
    return { ...opened, outcome: "verified", adult: adultsOnly || thisYear - Number(year) > ADULT_AGE };
  }
  async function submit(resend = false) {
    if (busy || sample || (resend && wait) || leads(resend)) return;
    const filled: Filled = {
      ...{ sheet, way, dial, selected, subdivision, asksRegion, day, month, year, password, name, handle },
      ...{ phone, email, digits, invite: invited ? invite : null },
    };
    const missing = missingIn(filled, resend);
    if (missing) {
      reason = missing;
      return;
    }
    const step = stepOf(sheet, resend),
      verify = checking && !resend;
    if (verify && (!challenge.can("check") || digits.length !== 6)) return;
    reason = "";
    begin(verify);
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
      const response = await post(step, filled, signal);
      // Signed out since this sheet opened, as when the answer that removed the account never came. The page then starts over.
      if (response.status === 401 && step === "about") return location.reload();
      const heard = await outcomeOf(response, number === unanswered);
      const result = await usedBefore(heard, step, filled, signal);
      if (signal.aborted && !late) return;
      if (takes(result, verify)) follow(result, step, resend);
    } catch {
      if (signal.aborted && !late) return;
      if (step === "parent") unanswered = number;
      if (verify) {
        challenge = code.create();
        codeLost = true;
      } else if (formMachine.can("offline")) formMachine.send(late ? "wrong" : "offline");
      reason = late ? "failed" : "noconn";
    } finally {
      clearTimeout(limit);
    }
  }
  /** Moves the machine by the answer. False when the card stays, and says why. */
  function takes({ outcome, says }: Outcome, verify: boolean) {
    if (outcome === "joining-closed") {
      if (verify) challenge = code.create();
      else formMachine.send("wrong");
      [reason, closed] = [outcome, says ?? ""];
      return false;
    }
    if (!verify) formMachine.send(formAfter(outcome));
    else if (outcome === "verified" || outcome === "signed-in") challenge.send("right");
    else {
      ({ challenge, digits, reason, tries } = rejectedCode(challenge, digits, tries, outcome));
      return false;
    }
    return true;
  }
  /** Goes on to the card that an answer leads to, or says on this one what is wrong. */
  function follow({ outcome, ...result }: Outcome, step: Sheet, resend: boolean) {
    switch (outcome) {
      case "signed-in":
        return ondone?.(!!result.waits, !!result.addsEmail);
      case "has-yes":
        return ondone?.(waits);
      case "country-closed":
        return turn("nocountry");
      case "too-young":
        if (step === "about" && !result.removed) reason = outcome;
        else turn("young");
        return;
      case "sent":
        if (resend) sentAgain();
        else turn(step === "signup" ? "code" : "newpw");
        return startWait();
      case "verified":
        [isAdult, waits] = [!!result.adult, !!result.waits];
        frame?.capture("signed up", waits ? "waits" : "in");
        return turn("name");
      case "saved":
        if (step === "name") turn("about");
        else if (result.adult) ondone?.(waits);
        else turn("parent");
        return;
      case "texted":
        turn("parentsent");
        if (resend) reason = "resent";
        return;
      case "taken":
        suggestions = result.suggestions ?? [];
    }
    reason = outcome === "locked" && shut ? "many" : reasonOf(outcome);
  }
  function sentAgain() {
    digits = "";
    tries = 0;
    codeLost = false;
    challenge = code.create();
    challenge.send("resend");
    formMachine = form.create();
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
      nocountry: reason === "told" || !tells ? w.clips : w.tell,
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
          {#if !mailOnly}<div class="way">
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
            </div>{/if}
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
          <p>{maybe ? e.gettingIn.sentIf(number) : by.sent(number)}</p>
          <CodeBoxes
            fieldsOnly
            label={codeWords.label}
            wrong={codeWords.wrong}
            resent={maybe ? e.gettingIn.resentIf : codeWords.resent}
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
            error={reason === "wrongpw" && mailOnly && way === "phone"
              ? e.phoneWrong
              : reason === "locked" || reason === "short" || reason === "easy" || reason === "wrongpw"
                ? by[reason]
                : undefined}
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
          <TextField
            label={w.display}
            bind:value={name}
            most={40}
            error={reason === "ourname" ? w.ourname : undefined}
          />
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
          {#if sheet === "signup" && reason !== "taken"}<p><TermsLine button={primary} /></p>{/if}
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
              {#if mailOnly}<Button variant="link" onclick={way === "email" ? usePhone : useEmail}>
                  {way === "email" ? e.byPhone : e.useEmail}
                </Button>{/if}
              <a class="about" href={resolve("/(public)/about")}>{words.gettingIn.about}</a>
            {/if}
          {:else if sheet === "signup"}
            {#if reason !== "taken"}<Button variant="link" onclick={() => turn("signin")}>{w.swap}</Button>{/if}
          {:else if sheet === "forgot"}<Button variant="link" onclick={() => turn("signin")}>{w.back}</Button>
          {:else if sheet === "parent"}<Button variant="quiet" onclick={() => ondone?.(waits)}>{w.skip}</Button>
          {:else if checking || sheet === "parentsent" || (sheet === "nocountry" && reason !== "told")}
            <div class="pair">
              {#if sheet === "nocountry"}
                {#if tells}<Button variant="quiet" onclick={close}>{w.clips}</Button>{/if}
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
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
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
      grid-template-columns: minmax(max-content, 1.6fr) minmax(max-content, 1fr) minmax(max-content, 1.2fr);
    }
    .fields :global(.three > :first-child) {
      grid-column: auto;
    }
    /* With large letters the month has its own row again. */
    @media (max-width: 19rem) {
      .fields :global(.three) {
        grid-template-columns: minmax(max-content, 1fr) minmax(max-content, 1fr);
      }
      .fields :global(.three > :first-child) {
        grid-column: 1 / -1;
      }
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
  @media (max-height: 35rem) and (orientation: portrait),
    (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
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
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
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
    /* Two boxes share the row, so each hint gets smaller letters, as on a phone held upright, to be read whole. */
    .fields :global(:is(.rk-field input, .cc)) {
      font-size: var(--text-md);
    }
    .fields :global(.cc) {
      padding-inline: var(--space-2);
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
    .joining > :global(button:first-child) {
      grid-column: 1;
    }
    .joining p {
      grid-column: 1 / -1;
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
  @media (max-height: 22rem) and (min-width: 30rem) and (orientation: landscape) {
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
