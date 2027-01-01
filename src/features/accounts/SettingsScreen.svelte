<!-- Linktree Settings on a solid Xbox Game Pass shell. -->
<script lang="ts">
  import { onMount, tick, untrack, type Snippet } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import PasswordField from "../../lib/ui/PasswordField.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import SwitchList from "../../lib/ui/SwitchList.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickSettingsWords } from "../../lib/words/settings/index.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import { consentCookie, consentValue, readConsent } from "../shell/consent.ts";
  import { forgetEvents } from "../shell/forget-events.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import DevicesCard from "./DevicesCard.svelte";
  import AccountFields from "./AccountFields.svelte";
  import { change, type Settings, type Section } from "./settings.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { keepMoves, moves } from "../../lib/ui/moves.ts";
  import { gapIn, together } from "../../lib/words/together.ts";

  let {
    settings,
    eventsOf,
    games = 0,
    gamesLabel,
    fromPeople = false,
    membershipLabel,
    membershipValue,
    peopleLabel,
    peopleValue,
    friendsLabel,
    textsLabel,
    textsValue,
    emailsLabel,
    emailsValue,
    videoLabel,
    videoValue,
    movesWords,
    section,
    kept = false,
    visit = (path: string) => location.assign(path),
    sample,
    lastPay,
    deleteReady = true,
  }: {
    settings: Settings;
    /** Whose events a no deletes, as the page has it. */ eventsOf?: string | null;
    games?: number;
    gamesLabel?: string;
    fromPeople?: boolean;
    membershipLabel?: string;
    membershipValue?: string;
    peopleLabel?: string;
    peopleValue?: string;
    friendsLabel?: string;
    textsLabel?: string;
    textsValue?: string;
    emailsLabel?: string;
    emailsValue?: string;
    videoLabel?: string;
    videoValue?: string;
    /** The Animations switch, kept on this device. */ movesWords?: { title: string; line: string };
    visit?: (path: string) => void;
    section?: Section;
    kept?: boolean;
    sample?: "phone" | "email" | "confirm" | "ask";
    /** For someone who is owed money, on the delete card and while the 14 days run: when it goes and what is paid first, in place of the first line. */ lastPay?: Snippet<
      [day: string]
    >;
    deleteReady?: boolean;
  } = $props();
  let peopleRow = $state<HTMLDivElement>();
  $effect(() => {
    if (fromPeople && peopleRow) void tick().then(() => giveFocus(peopleRow?.querySelector("button")));
  });
  let moving = $state(true);
  onMount(() => (moving = moves()));
  const words = getWords();
  const w = pickSettingsWords(words.locale);
  const date = $derived(
    new Intl.DateTimeFormat(words.locale, { day: "numeric", month: "long", timeZone: "America/Chicago" }).format(
      settings.date,
    ),
  );
  let language = $state(untrack(() => section === "language"));
  const onlanguage = () => (language = true);
  const onback = () => visit("/settings");
  const onclose = () => visit("/feed");
  const navigate = (path: string) => (settings.deleting ? undefined : () => visit(path));
  let errors = $state(untrack(() => settings.consent.errors));
  // Save answers both switches, so a yes the cookie card still has to ask about starts off here, as it does there.
  let analytics = $state(untrack(() => settings.consent.analytics && settings.consent.answered !== false));
  let busy = $state(false);
  let failure = $state("");
  /** Asked again before the account goes, so nobody deletes it from a screen that was left open. */
  let password = $state("");
  const them: Record<string, string> = {
    wrongpw: words.gettingIn.wrongpw,
    many: words.gettingIn.many,
    locked: words.gettingIn.locked,
  };
  /** They were signed out meanwhile, so the button leads there. */
  let signedOut = $state(false);
  // Another choice hasn't failed yet, so the button is Save again.
  $effect(() => {
    void [errors, analytics];
    failure = "";
    signedOut = false;
  });
  const status = $derived(
    busy ? "saving" : failure ? "failed" : settings.deleting ? "deleting" : kept ? "saved" : "rest",
  );

  const deleteBlocked = $derived(section === "delete" && !deleteReady);
  async function save() {
    if (busy || deleteBlocked) return;
    busy = true;
    try {
      if (section === "cookies") {
        const before = readConsent(undefined, document.cookie);
        document.cookie = consentCookie(
          // A yes that stands as it was isn't a new answer.
          consentValue({ errors, analytics }, new Date(), analytics && before.answered ? before : undefined),
          location.protocol === "https:",
        );
        const saved = readConsent(undefined, document.cookie);
        if (saved.day && saved.errors === errors && saved.analytics === analytics) {
          const how = analytics ? "gone" : await forgetEvents(eventsOf);
          if (how === "gone") return onback();
          signedOut = how === "sign-in";
          failure = signedOut ? words.cookies.signInToDelete : words.cookies.notDeleted;
          return;
        }
      } else {
        const result = await change("delete", { password });
        if (result.outcome === "deleting") return onback();
        if (result.outcome === "staff") {
          failure = w.staff;
          return;
        }
        if (them[result.outcome]) {
          failure = them[result.outcome]!;
          return;
        }
      }
      failure = words.common.didntSave;
    } catch {
      failure = words.gettingIn.noconn;
    } finally {
      busy = false;
    }
  }
</script>

{#if !section}
  <Card open look="solid" title={words.feed.settings} {onclose} {onlanguage}>
    <div data-state={status} data-settings="settings" class="list">
      {#if settings.deleting}
        <div role="status" class="banner">
          {#if lastPay}{@render lastPay(date)}{:else}<strong>{w.goes(date)}</strong>{gapIn(words.locale)}{w.until}{/if}
        </div>
      {:else if kept}<p role="status">{w.kept}</p>{/if}
      <div class="rows" class:still={settings.deleting}>
        <Row title={w.name} value={settings.name} onclick={navigate("/settings/name")} />
        {#if !hides("phone")}<Row
            title={w.phone}
            value={settings.ending ? "•••• " + settings.ending : w.add}
            onclick={navigate("/settings/phone")}
          />{/if}
        <Row title={words.field.email} value={settings.email || w.add} onclick={navigate("/settings/email")} />
        <Row title={words.gettingIn.password} onclick={navigate("/settings/password")} />
        <Row title={w.devices} value={w.places(settings.count)} onclick={navigate("/settings/devices")} />
        <Row title={words.languageCard.title} value={words.language.name} onclick={navigate("/settings/language")} />
        <Row
          title={words.cookies.title}
          value={w.cookies(Number(errors) + Number(analytics))}
          onclick={navigate("/settings/cookies")}
        />
        {#if membershipLabel}<Row
            title={membershipLabel}
            value={membershipValue}
            onclick={navigate("/settings/membership")}
          />{/if}
        {#if textsLabel}<Row title={textsLabel} value={textsValue} onclick={navigate("/settings/texts")} />{/if}
        {#if emailsLabel}<Row title={emailsLabel} value={emailsValue} onclick={navigate("/settings/emails")} />{/if}
        {#if settings.teen && !hides("taste")}<Row title={w.feed} onclick={navigate("/settings/feed")} />{/if}
        {#if friendsLabel}<Row title={friendsLabel} onclick={navigate("/settings/friends")} />{/if}
        {#if peopleLabel}
          <div bind:this={peopleRow}>
            <Row title={peopleLabel} value={peopleValue} onclick={navigate("/settings/people")} />
          </div>
        {/if}
        {#if videoLabel}<Row title={videoLabel} value={videoValue} onclick={navigate("/settings/video")} />{/if}
        {#if !settings.deleting && gamesLabel}
          <Row
            title={gamesLabel}
            value={games ? String(games) : undefined}
            onclick={navigate(games ? "/make" : "/studio")}
          />
        {/if}
      </div>
      {#if movesWords}
        <div class="rows moves"><Switch {...movesWords} bind:checked={moving} onchange={keepMoves} /></div>
      {/if}
      <div class="rows" class:still={settings.deleting}>
        <Row title={w.help} onclick={navigate("/help")} />
        <Row title={words.gettingIn.about} onclick={navigate("/about")} />
        <Row title={w.terms} onclick={navigate("/terms")} />
        <Row title={words.gettingIn.privacy} onclick={navigate("/privacy")} />
      </div>
    </div>
    {#snippet actions()}
      {#if settings.deleting}
        <form method="post" action="?/keep" onsubmit={() => (busy = true)}>
          <Button type="submit" wide state={busy ? "busy" : "rest"}>{w.keep}</Button>
        </form>
      {:else}
        <div class="pair out">
          <form method="post" action="/sign-out"><Button type="submit" wide variant="quiet">{w.signOut}</Button></form>
          <Button wide variant="remove" onclick={navigate("/settings/delete")}>{w.delete}</Button>
        </div>
      {/if}
    {/snippet}
  </Card>
{:else if section === "devices" && settings.devices}
  <DevicesCard devices={settings.devices} {onback} {onclose} {onlanguage} />
{:else if section === "cookies" || section === "delete"}
  <Card
    open
    look="solid"
    title={section === "cookies" ? words.cookies.title : w.question}
    {onback}
    {onclose}
    {onlanguage}
  >
    <div class="details" data-state={status} data-settings={section}>
      {#if section === "cookies"}
        <p>{words.cookies.line}</p>
        <SwitchList>
          <Switch {...words.cookies.breaks} bind:checked={errors} />
          <Switch {...words.cookies.likes} bind:checked={analytics} />
        </SwitchList>
        <p>{words.cookies.note}</p>
        <Button variant="link" onclick={() => visit("/cookies")}>{words.cookies.whole}</Button>
      {:else}
        {#if lastPay}{@render lastPay(date)}{:else}<p>{together(w.goes(date), w.lost)}</p>{/if}
        {#if settings.maker}<p>{w.maker}</p>{/if}
        <PasswordField label={words.gettingIn.yourPassword} bind:value={password} />
      {/if}
      {#if failure}<FieldError text={failure} />{/if}
    </div>
    {#snippet actions()}
      <div class="pair">
        <Button
          wide
          variant={section === "delete" ? "danger" : "main"}
          state={busy ? "busy" : deleteBlocked ? "disabled" : "rest"}
          busyWord={words.common.saving}
          onclick={signedOut ? () => visit("/sign-in?next=/settings/cookies") : save}
        >
          {section === "delete" ? w.delete : signedOut ? words.common.signIn : words.cookies.save}
        </Button>
        {#if section === "delete"}<Button wide variant="quiet" onclick={onback}>{w.keep}</Button>{/if}
      </div>
    {/snippet}
  </Card>
{:else if section !== "language" && section !== "devices" && section !== "membership" && section !== "video" && section !== "people" && section !== "friends" && section !== "texts" && section !== "emails"}
  <AccountFields {settings} {section} {sample} {onback} {onclose} {onlanguage} />
{/if}
<LanguagePicker
  solid
  bind:open={language}
  onclose={() => {
    if (section === "language") onback();
  }}
/>

<style>
  .list {
    display: grid;
    gap: var(--space-3);
  }
  .rows.moves,
  .rows.still,
  .banner {
    background: var(--felt-raised);
    border-radius: var(--radius-box);
  }
  .rows {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
  }
  /* While the account is going, its rows open nothing: one box that only tells. */
  .rows.still {
    gap: 0;
  }
  .rows.moves {
    display: block;
    padding: 0 var(--space-4);
  }
  /* Only this device knows that the switch is off, so the server draws it on. Not shown until the page's script has read it. */
  :global(:root[data-motion="off"] dialog[data-arrives="drawn"]) .moves :global(.track) {
    visibility: hidden;
  }
  .rows :global(.row) {
    min-height: var(--row-dense);
    margin: 0;
    padding: var(--space-2) var(--space-4);
  }
  .rows :global(.value) {
    flex: 0 1 auto;
    max-width: 48%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .rows :global(.words) {
    min-width: min-content;
  }
  .rows :global(.title) {
    overflow-wrap: break-word;
    line-height: var(--line-tight);
  }
  .rows > div {
    display: contents;
  }
  .banner {
    padding: var(--space-3);
    color: var(--sage);
  }
  .banner strong {
    display: block;
    color: var(--coral);
    font-size: var(--text-lg);
  }
  .details,
  .pair {
    display: grid;
    gap: var(--space-2);
  }
  .out {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: center;
  }
  .out :global(.button) {
    padding: 0 var(--space-2);
    line-height: var(--line-tight);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .out {
      grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    }
    .out :global(.remove) {
      font-size: var(--text-md);
    }
  }
  /* More rows show at once: two in a line on a computer, three on a sideways phone, which leaves out the values. */
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .rows {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .rows :global(.row) {
      gap: var(--space-2);
      padding: var(--space-2) var(--space-3);
      border-top: 0;
    }
  }
  @media (min-width: 30rem) and (orientation: landscape) and (max-height: 31.25rem) {
    .rows {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .rows :global(.row) {
      min-height: var(--target-small);
      padding: var(--space-1) var(--space-3);
      border-top: 0;
      font-size: var(--text-sm);
    }
    /* No room for the values. A screen reader still reads them. */
    .rows :global(.row) {
      position: relative;
    }
    .rows :global(.value) {
      position: absolute;
      width: var(--thin-line);
      height: var(--thin-line);
      overflow: hidden;
      clip-path: inset(50%);
    }
    .pair:has(> :nth-child(2)) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
