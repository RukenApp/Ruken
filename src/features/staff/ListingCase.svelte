<!-- One extra, achievement, language or version players pick that waits for a check, laid out as a game's case is (staff.html): what players will see, beside what
     they see now, then who made it, the game to try it in and the answer. -->
<script lang="ts">
  import { tick } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { timedFetch } from "../../lib/machines/budget.ts";
  import { pickLanguagesWords } from "../../lib/words/gamelanguages/index.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import {
    listingReasons,
    NOTE_LETTERS,
    sendBackProblem,
    type ListedAchievement,
    type ListedEdition,
    type ListedExtra,
    type ListingCall,
  } from "../checks/checks.browser.ts";
  import { megabytes } from "../gamefiles/gamefiles.browser.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import BlurredPicture from "./BlurredPicture.svelte";
  import LockCard from "./LockCard.svelte";
  import LockFile from "./LockFile.svelte";
  import PlayItYourself from "./PlayItYourself.svelte";
  import PressError from "./PressError.svelte";
  import { pressed } from "./rooms/waiting.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { dayOf, dollars, visit, type Listing, type LockAsk } from "./views.ts";
  let {
    onback,
    view,
    initial,
  }: { onback?: () => void; view: Listing; /** The answer whose card is open. */ initial?: ListingCall["decision"] } =
    $props();
  const { locale } = getWords(),
    { staff: w, checks } = pickMakerWords(locale),
    {
      held: { harm },
      own,
      notCall,
      shell,
    } = pickStaffWords(locale),
    s = pickSellingWords(locale),
    spoken = pickLanguagesWords(locale).check;
  // svelte-ignore state_referenced_locally
  let asking = $state(initial);
  let phase = $state("ready"),
    message = $state(""),
    note = $state(""),
    language = $state(false),
    picked = $state<Record<string, boolean>>({});
  let locking = $state<LockAsk>(),
    locked = $state(false);
  const address = $derived("/api/staff/listings/" + view.id),
    busy = $derived(phase === "deciding"),
    answered = $derived(phase === "decided" || phase === "conflict");
  const reasons = $derived(listingReasons(view.kind));
  /** What was decided. The buttons that held the focus are gone, so it takes it. */
  let said = $state<HTMLElement>();

  type Shown = { name: string; picture: string | null; lines: { title: string; value: string }[] };
  const extra = ({ kind, name, says, priceCents, picture, lastDay }: ListedExtra, { rows } = s.extra): Shown => ({
    name,
    picture,
    lines: [
      { title: rows.kind, value: s.kinds[kind].name },
      { title: rows.says, value: says },
      { title: rows.price, value: dollars(priceCents, locale) },
      ...(lastDay ? [{ title: rows.lastDay, value: dayOf(lastDay, locale) }] : []),
    ],
  });
  const award = ({ name, how, secret }: ListedAchievement, { rows, isSecret, isShown } = s.achievements): Shown => ({
    name,
    picture: null,
    lines: [
      { title: rows.how, value: how },
      { title: rows.secret, value: secret ? isSecret : isShown },
    ],
  });
  const edition = ({ name, says, age }: ListedEdition, { editionRows: rows } = s.check): Shown => ({
    name,
    picture: null,
    lines: [
      { title: rows.says, value: says },
      { title: rows.age, value: age },
    ],
  });
  /** A language has no card of its own: each of its lines is read beside its English. */
  const asked = $derived(
    view.kind === "language"
      ? { name: view.asked.name, picture: null, lines: [] }
      : view.kind === "extra"
        ? extra(view.asked)
        : view.kind === "edition"
          ? edition(view.asked)
          : award(view.asked),
  );
  const out = $derived(
    view.kind === "language"
      ? null
      : view.kind === "extra"
        ? view.out && extra(view.out)
        : view.kind === "edition"
          ? view.out && edition(view.out)
          : view.out && award(view.out),
  );

  const valueOf = ({ lines }: Shown, title: string) => lines.find(line => line.title === title)?.value;
  /** What is new in a change, by the names its rows have. */
  const changes = $derived(
    !out
      ? []
      : [
          ...(asked.name === out.name ? [] : [s.extra.rows.name]),
          ...(asked.picture === out.picture ? [] : [s.extra.rows.picture]),
          ...[...new Set([...asked.lines, ...out.lines].map(({ title }) => title))].filter(
            title => valueOf(asked, title) !== valueOf(out, title),
          ),
          ...(view.kind === "edition" && view.files.fresh ? [s.check.newFiles] : []),
        ],
  );
  /** What to try in the game, and in which version of it. */
  const how = $derived(
    view.kind === "edition"
      ? [s.check.editionPlay, s.check.editionPlays[view.plays ?? "waiting"]]
      : [
          ...(view.kind === "extra"
            ? [s.check.play]
            : view.kind === "achievement"
              ? [view.asked.how, s.check.earn]
              : []),
          ...(view.plays ? [s.check.plays[view.plays]] : []),
        ],
  );

  // svelte-ignore state_referenced_locally
  let played = $state(view.played),
    player = $state<PlayItYourself>();
  /** Nobody lets in what they haven't played, and nobody plays a language. */
  const unplayed = $derived(!played && view.kind !== "language");
  const opened = () => {
    played = true;
    if (phase === "failed") phase = "ready";
  };
  function close() {
    asking = undefined;
    if (phase === "failed") phase = "ready";
  }
  /** The card goes first: the game covers the whole screen, and gives the focus back to its own button. */
  async function playFirst() {
    close();
    await tick();
    await player?.playNow();
  }
  async function decide(decision: ListingCall["decision"]) {
    if (busy) return;
    const chosen = reasons.filter(({ code }) => picked[code]).map(({ code }) => code);
    const problem = decision === "sent_back" && sendBackProblem(view.kind, chosen, note);
    if (problem) {
      message = problem;
      phase = "failed";
      return;
    }
    phase = "deciding";
    try {
      const response = await timedFetch(address, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          version: view.version,
          decision,
          ...(decision === "sent_back" && { reasons: chosen, note }),
        }),
      });
      message = (await response.json()).says;
      phase = response.ok ? "decided" : response.status === 409 ? "conflict" : "failed";
      if (phase !== "failed") {
        asking = undefined;
        pressed();
      }
    } catch {
      phase = "failed";
      message = w.failed;
    }
    await tick();
    giveFocus(said);
  }
</script>

<!-- A change that keeps its picture shows it twice. The lock is under the first, and once it is pressed neither shows. -->
{#snippet shown({ name, picture, lines }: Shown, again = false)}
  {@const file = view.pictures.find(({ src }) => src === picture)}
  <b>{name}</b>
  {#if file && !again}
    <LockFile
      file={file.key}
      about={name}
      ai={file.ai}
      lock={view.lock}
      locks={view.locks}
      room="games"
      onlock={ask => (locking = ask)}
      onlocked={() => (locked = true)}
    >
      {#if file.held}<BlurredPicture src={file.src} title={name} />{:else}<img src={file.src} alt={name} />{/if}
    </LockFile>
  {:else if file && !locked}<img src={file.src} alt={name} />{/if}
  {#each lines as { title, value } (title)}<div>
      <small>{title}</small>
      <p>{value}</p>
    </div>{/each}
{/snippet}

<StaffPage {onback} blocked={!!asking || !!locking} title={w.queue} room="games" back="/staff/games" {phase}>
  <h1>{view.asked.name}</h1>
  {#if view.kind === "language"}
    <Tile title={spoken.count(view.asked.lines.length)}>
      <p>{spoken.ask(view.asked.name)}</p>
      <ul class="spoken">
        {#each view.asked.lines as { from, to, was } (from)}
          <li>
            <small>{spoken.english}</small>
            <p lang="en">{from}</p>
            <small>{view.asked.name}</small>
            <p lang={view.code} dir="auto"><b>{to}</b></p>
            {#if was !== null}<small>{spoken.now}</small>
              <p lang={view.code} dir="auto">{was}</p>{/if}
          </li>
        {/each}
      </ul>
    </Tile>
  {:else}<div class="listing" data-listing="waiting">
      <Tile title={s.check.waiting}>
        {@render shown(asked)}
        <div>
          <small>{s.achievements.rows.code}</small>
          <p><code>{view.code}</code></p>
        </div>
        {#if view.pictures.length && view.lock && !view.locks}<p class="harm">
            {view.lock === "owner" ? harm.fileOwner : harm.file}
          </p>{/if}
      </Tile>
      {#if view.kind === "edition"}
        <Tile title={s.check.editionRows.files}>
          <b>{view.files.from}</b>
          <p>{s.check.editionBytes(megabytes(view.files.bytes))}</p>
          <div>
            <small>{s.check.editionRows.content}</small>
            <p>{view.files.content}</p>
          </div>
          <div>
            <small>{s.check.editionRows.scan}</small>
            {#each view.findings ?? [w.noScan] as finding (finding)}<p>{finding}</p>{:else}<p>{w.clean}</p>{/each}
            {#if view.files.outside.length}<p>{w.outside(view.files.outside.join(", "))}</p>{/if}
          </div>
        </Tile>
      {/if}
      {#if out}<Tile title={view.kind !== "extra" ? w.live : view.off ? s.state.off : s.check.now}>
          {@render shown(out, out.picture === asked.picture)}
        </Tile>{/if}
    </div>{/if}
  {#snippet side()}
    <div class="side" inert={!!locking}>
      <Tile title={s.check[view.kind]}>
        <b>{view.game.name}</b>
        <p>{view.maker}</p>
        {#if changes.length}<b>{w.changes}</b>
          <p>{changes.join(" · ")}</p>{/if}
      </Tile>
      {#if view.plays && !view.own && !answered}
        <PlayItYourself
          bind:this={player}
          title={view.asked.name}
          {address}
          version={view.version}
          blocked={!!asking}
          onopened={opened}
          {how}
          extra={view.kind === "extra" ? view.code : undefined}
          award={view.kind === "achievement" ? { code: view.code, name: view.asked.name } : undefined}
        />
      {/if}
      <div inert={!!asking}>
        <Tile title={view.own ? notCall : w.call}>
          {#if answered}
            <p role="status" tabindex="-1" bind:this={said}>{message}</p>
            <Button wide onclick={() => visit("/staff/games")}>{w.queue}</Button>
          {:else if view.own}<p>{own[view.own]}</p>
          {:else}
            {#if phase === "failed" && !asking}<PressError text={message} />{/if}
            {#if view.stop}<p>{view.stop === "over" ? s.check.over : s.check.noGame}</p>
            {:else}<Button wide state={busy ? "disabled" : "rest"} onclick={() => (asking = "accepted")}>
                {w.accept}
              </Button>{/if}
            <Button
              wide
              variant={view.stop ? "main" : "quiet"}
              state={busy ? "disabled" : "rest"}
              onclick={() => (asking = "sent_back")}
            >
              {w.send}
            </Button>
          {/if}
        </Tile>
      </div>
    </div>
  {/snippet}
</StaffPage>
<LockCard bind:ask={locking} lock={view.lock} />
{#if asking === "accepted" && unplayed}
  <Card open scrolls look="solid" title={w.play} onclose={close} onlanguage={() => (language = true)}>
    <p>{checks.unplayed}</p>
    {#snippet actions()}<Button wide onclick={playFirst}>{w.play}</Button>{/snippet}
  </Card>
{:else if asking === "accepted"}
  <Card open scrolls look="solid" title={shell.sure} onclose={close} onlanguage={() => (language = true)}>
    <p>{s.check[view.kind === "edition" ? "letInVersion" : "letIn"][view.out ? "change" : "new"](view.asked.name)}</p>
    {#snippet actions()}
      {#if phase === "failed"}<PressError text={message} />{/if}
      <Button wide state={busy ? "busy" : "rest"} onclick={() => decide("accepted")}>{w.accept}</Button>
    {/snippet}
  </Card>
{:else if asking}
  <Card open scrolls look="solid" title={w.send} onclose={close} onlanguage={() => (language = true)}>
    <div class="reasons">
      <p>{s.check.why}</p>
      {#each reasons as { code, staff } (code)}<Switch
          title={staff}
          bind:checked={() => !!picked[code], on => (picked[code] = on)}
        />{/each}
      <TextArea label={s.check.note} bind:value={note} most={NOTE_LETTERS} rows={2} />
    </div>
    {#snippet actions()}
      {#if phase === "failed"}<PressError text={message} />{/if}
      <Button wide state={busy ? "busy" : "rest"} onclick={() => decide("sent_back")}>{w.send}</Button>
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  .side,
  .listing {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  .listing {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
    align-items: start;
  }
  .reasons {
    display: grid;
    gap: var(--space-2);
  }
  .spoken {
    display: grid;
    gap: var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .spoken li {
    display: grid;
    gap: var(--space-1);
  }
  .spoken li + li {
    padding-top: var(--space-4);
    border-top: var(--thin-line) solid var(--wash);
  }
  .spoken p {
    margin: 0;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
  img {
    width: 100%;
    display: block;
    border-radius: var(--radius-field);
  }
  code {
    overflow-wrap: anywhere;
  }
  .harm {
    margin: 0;
    color: var(--coral-light);
    font-weight: var(--weight-strong);
    line-height: var(--line-tight);
  }
</style>
