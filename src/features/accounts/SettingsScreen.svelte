<!-- Linktree Settings on a solid Xbox Game Pass shell. -->
<script lang="ts">
  import { tick, untrack, type Snippet } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { consentCookie, consentValue, readConsent } from "../shell/consent.ts";
  import { forgetEvents } from "../shell/forget-events.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import DevicesCard from "./DevicesCard.svelte";
  import AccountFields from "./AccountFields.svelte";
  import { change, type Settings, type Section } from "./settings.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  let { settings, eventsOf, games = 0, gamesLabel, fromPeople = false, membershipLabel, membershipValue, peopleLabel, peopleValue, friendsLabel, textsLabel, textsValue, videoLabel, videoValue, section, kept = false, visit = (path: string) => location.assign(path), sample, lastPay, deleteReady = true }: {
    settings: Settings; /** Whose events a no deletes, as the page has it. */ eventsOf?: string | null; games?: number; gamesLabel?: string; fromPeople?: boolean; membershipLabel?: string; membershipValue?: string; peopleLabel?: string; peopleValue?: string; friendsLabel?: string; textsLabel?: string; textsValue?: string; videoLabel?: string; videoValue?: string; visit?: (path: string) => void; section?: Section; kept?: boolean; sample?: "phone" | "email" | "confirm" | "ask";
    /** For someone who is owed money, on the delete card and while the 14 days run: when it goes and what is paid first, in place of the first line. */ lastPay?: Snippet<[day: string]>;
    deleteReady?: boolean;
  } = $props();
  let peopleRow = $state<HTMLDivElement>();
  $effect(() => {
    if (fromPeople && peopleRow) void tick().then(() => giveFocus(peopleRow?.querySelector("button")));
  });
  const words = getWords();
  const w = words.settings;
  const date = $derived(new Intl.DateTimeFormat(words.locale, { day: "numeric", month: "long", timeZone: "America/Chicago" }).format(settings.date));
  let language = $state(untrack(() => section === "language"));
  const onlanguage = () => language = true;
  const onback = () => visit("/settings");
  const onclose = () => visit("/feed");
  const navigate = (path: string) => settings.deleting ? undefined : () => visit(path);
  let errors = $state(untrack(() => settings.consent.errors));
  // Save answers both switches, so a yes the cookie card still has to ask about starts off here, as it does there.
  let analytics = $state(untrack(() => settings.consent.analytics && settings.consent.answered !== false));
  let busy = $state(false);
  let failure = $state("");
  /** They were signed out meanwhile, so the button leads there. */
  let signedOut = $state(false);
  // Another choice hasn't failed yet, so the button is Save again.
  $effect(() => {
    void [errors, analytics];
    failure = "";
    signedOut = false;
  });
  const status = $derived(busy ? "saving" : failure ? "failed" : settings.deleting ? "deleting" : kept ? "saved" : "rest");

  const deleteBlocked = $derived(section === "delete" && !deleteReady);
  async function save() {
    if (busy || deleteBlocked) return;
    busy = true;
    try {
      if (section === "cookies") {
        document.cookie = consentCookie(consentValue({ errors, analytics }, new Date()), location.protocol === "https:");
        const saved = readConsent(undefined, document.cookie);
        if (saved.day && saved.errors === errors && saved.analytics === analytics) {
          const how = analytics ? "gone" : await forgetEvents(eventsOf);
          if (how === "gone") return onback();
          signedOut = how === "sign-in";
          failure = signedOut ? words.cookies.signInToDelete : words.cookies.notDeleted;
          return;
        }
      } else {
        const result = await change("delete");
        if (result.outcome === "deleting") return onback();
        if (result.outcome === "staff") { failure = w.staff; return; }
      }
      failure = words.common.didntSave;
    } catch { failure = words.gettingIn.noconn; }
    finally { busy = false; }
  }
</script>

{#if !section}
  <Card open look="solid" title={words.feed.settings} {onclose} {onlanguage}>
    <div data-state={status} data-settings="settings" class="list">
      {#if settings.deleting}
        <div role="status" class="banner">{#if lastPay}{@render lastPay(date)}{:else}<strong>{w.goes(date)}</strong> {w.until}{/if}</div>
      {:else if kept}<p role="status">{w.kept}</p>{/if}
      <div class="rows">
        <Row title={w.name} value={settings.name} onclick={navigate("/settings/name")} />
        {#if !settings.deleting && gamesLabel}
          <Row title={gamesLabel} value={games ? String(games) : undefined}
            onclick={navigate(games ? "/make" : "/studio")} />
        {/if}
        <Row title={w.phone} value={settings.ending ? "•••• " + settings.ending : w.add} onclick={navigate("/settings/phone")} />
        <Row title={words.field.email} value={settings.email || w.add} onclick={navigate("/settings/email")} />
        <Row title={words.gettingIn.password} onclick={navigate("/settings/password")} />
        <Row title={w.devices} value={w.places(settings.count)} onclick={navigate("/settings/devices")} />
        {#if membershipLabel}<Row title={membershipLabel} value={membershipValue} onclick={navigate("/settings/membership")} />{/if}
        {#if settings.teen}<Row title={w.feed} onclick={navigate("/settings/feed")} />{/if}
        {#if friendsLabel}<Row title={friendsLabel} onclick={navigate("/settings/friends")} />{/if}
        {#if peopleLabel}
          <div bind:this={peopleRow}><Row title={peopleLabel} value={peopleValue} onclick={navigate("/settings/people")} /></div>
        {/if}
        {#if textsLabel}<Row title={textsLabel} value={textsValue} onclick={navigate("/settings/texts")} />{/if}
        {#if videoLabel}<Row title={videoLabel} value={videoValue} onclick={navigate("/settings/video")} />{/if}
        <Row title={words.languageCard.title} value={words.language.name} onclick={navigate("/settings/language")} />
        <Row title={w.help} onclick={navigate("/help")} />
        <Row title={w.about} onclick={navigate("/about")} />
        <Row title={w.terms} onclick={navigate("/terms")} />
        <Row title={words.cookies.title} value={w.cookies(Number(errors) + Number(analytics))} onclick={navigate("/settings/cookies")} />
        <Row title={words.gettingIn.privacy} onclick={navigate("/privacy")} />
      </div>
    </div>
    {#snippet actions()}
      {#if settings.deleting}
        <form method="post" action="?/keep" onsubmit={() => busy = true}>
          <Button type="submit" wide state={busy ? "busy" : "rest"}>{w.keep}</Button>
        </form>
      {:else}
        <div class="pair">
          <form method="post" action="/sign-out"><Button type="submit" wide variant="quiet">{w.signOut}</Button></form>
          <Button wide variant="remove" onclick={navigate("/settings/delete")}>{w.delete}</Button>
        </div>
      {/if}
    {/snippet}
  </Card>
{:else if section === "devices" && settings.devices}
  <DevicesCard devices={settings.devices} {onback} {onclose} {onlanguage} />
{:else if section === "cookies" || section === "delete"}
  <Card open look="solid" title={section === "cookies" ? words.cookies.title : w.question} {onback} {onclose} {onlanguage}>
    <div class="details" data-state={status} data-settings={section}>
      {#if section === "cookies"}
        <p>{words.cookies.line}</p>
        <Switch {...words.cookies.breaks} bind:checked={errors} />
        <Switch {...words.cookies.likes} bind:checked={analytics} />
        <p>{words.cookies.note}</p>
        <Button variant="link" onclick={() => visit("/cookies")}>{words.cookies.whole}</Button>
      {:else}
        {#if lastPay}{@render lastPay(date)}{:else}<p>{w.goes(date)} {w.lost}</p>{/if}
        {#if settings.maker}<p>{w.maker}</p>{/if}
      {/if}
      {#if failure}<FieldError text={failure} />{/if}
    </div>
    {#snippet actions()}
      <div class="pair">
        <Button wide variant={section === "delete" ? "danger" : "main"} state={busy ? "busy" : deleteBlocked ? "disabled" : "rest"}
          busyWord={words.common.saving} onclick={signedOut ? () => visit("/sign-in?next=/settings/cookies") : save}>{section === "delete" ? w.delete : signedOut ? words.common.signIn : words.cookies.save}</Button>
        {#if section === "delete"}<Button wide variant="quiet" onclick={onback}>{w.keep}</Button>{/if}
      </div>
    {/snippet}
  </Card>
{:else if section !== "language" && section !== "devices" && section !== "membership" && section !== "video" && section !== "people" && section !== "friends" && section !== "texts"}
  <AccountFields {settings} {section} {sample} {onback} {onclose} {onlanguage} />
{/if}
<LanguagePicker solid bind:open={language} onclose={() => { if (section === "language") onback(); }} />

<style>
  .list :global(.value) { max-width: 44%; overflow: hidden; text-overflow: ellipsis; }
  .list { display: grid; gap: var(--space-3); }
  .rows, .banner { background: var(--felt-raised); border-radius: var(--radius-box); }
  .rows :global(.row) { border-radius: var(--radius-none); }
  .rows > :global(.row:first-child) { border-top: 0; }
  .banner { padding: var(--space-3); color: var(--sage); }
  .banner strong { display: block; color: var(--coral); font-size: var(--text-lg); }
  .details, .pair { display: grid; gap: var(--space-2); }
  @media (orientation: landscape) and (max-height: 31.25rem) {
    .pair:has(> :nth-child(2)) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
</style>
