<!-- One child safety case (staff.html #law.child.case and .reported): what was sent, what we know, and the report, which
     a person makes. The picture, the clip or the words of a post show only after a press and are dropped when the page is left.
     Reference: Xbox Game Pass. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import CopyButton from "../../lib/ui/CopyButton.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { playClip } from "../../lib/machines/player.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorDeskWords } from "../../lib/words/creatordesk/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "./send.ts";
  import { STILLS, unpackStills } from "../childsafety/childsafety.browser.ts";
  import CloseForGood, { type Sample as CloseSample } from "./CloseForGood.svelte";
  import ReasonCard from "./ReasonCard.svelte";
  import { REPORT_NUMBER, TIP_LINE, type CaseView } from "./rooms/child-safety.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { waited } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Ask = "report" | "not-harm";
  /** Where it is once it isn't harm: a picture is back in Held, or in its game, a post is up again, still down, as it was changed, or up with the same words, and either can be gone but for our copy. */
  type NotHarm = "back" | "up" | "down" | "edited" | "stays" | "kept";
  let {
    view,
    onback,
    sample,
  }: {
    view: CaseView;
    onback?: () => void;
    /** For the catalogue. */ sample?: {
      picture?: string | string[];
      wrote?: string;
      ask?: Ask;
      answer?: NotHarm;
      number?: string;
      failed?: string;
      close?: CloseSample;
    };
  } = $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    creators = pickCreatorDeskWords(locale).childSafety;
  const start = untrack(() => ({ view, sample }));
  /** A case about words, or about a game's clip or picture, says a few things in another way. */
  const ofPost = words.childSafety.ofPost,
    isLabel = $derived(["name", "line", "handle"].some(kind => kind === view.post?.kind));
  const isClip = $derived(view.kind === "clip" || view.kind === "fan_clip"),
    ofGame = $derived(view.kind === "clip" || view.kind === "game_picture");
  /** Its owner took it away before it was locked. Of a clip that was gone we keep the pictures our AI was sent, and of some we keep no file. */
  const taken = $derived(view.facts?.taken),
    isStills = $derived(view.type === STILLS),
    lost = $derived(taken === "lost");
  const w = $derived({
    ...words.childSafety,
    ...(ofGame && words.childSafety.ofGame),
    ...(isClip && words.childSafety.ofClip),
    ...(view.kind === "fan_clip" && creators.ofFan),
    ...(view.stream && creators.ofStream),
    ...(isStills && words.childSafety.ofStills),
    ...(taken && words.childSafety.ofTaken),
    ...(lost && words.childSafety.ofTaken.lost),
    ...(view.post && ofPost),
    ...(view.post && !view.wasUp && ofPost.older),
    ...(isLabel && ofPost.label),
    ...(view.post?.kind === "handle" && ofPost.handle),
  });
  const thing = $derived(
    view.stream ? creators.kinds.stream : view.post ? words.queue.kinds[view.post.kind] : w.kinds[view.kind],
  );
  let pictures = $state<string[]>([start.sample?.picture ?? []].flat()),
    wrote = $state(start.sample?.wrote),
    number = $state(start.sample?.number ?? ""),
    wrong = $state("");
  /** The picture or the words were on this page since it was opened. Nobody says what a thing is that they haven't seen, and the server refuses it too. */
  let seen = $state(start.sample?.picture !== undefined || start.sample?.wrote !== undefined);
  let ask = $state(start.sample?.ask),
    busy = $state<Ask | "show" | undefined>(),
    problem = $state(start.sample?.failed ?? ""),
    showProblem = $state("");
  /** What this person answered here, before the page is opened again. */
  let closing = $state(false),
    answer = $state<"reported" | NotHarm | undefined>(start.sample?.answer),
    opener: HTMLElement | null = null,
    outcome = $state<HTMLElement>();
  const age = (at: string) => waited(at, view.now, locale);
  // The day they turned 18 is kept as a day and no moment, so it has no time zone to be put in.
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" });
  // A report needs the second it happened, and in which time zone.
  const moment = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "long", timeZone: "America/Chicago" });
  const at = (when: string) => moment.format(new Date(when));

  const { facts } = $derived(view);
  const known = $derived(
    [
      [w.fact.what, thing],
      ...(view.post || view.stream || lost
        ? []
        : [[w.fact.file, isStills ? words.childSafety.ofStills.type : view.type]]),
      [w.fact.sent, view.sentAt && at(view.sentAt)],
      [w.fact.seen, view.wasUp ? w.wasUp : w.wasHeld],
      ...(facts?.post
        ? [
            ...(facts.post.game ? [[w.fact.game, facts.post.game]] : []),
            [w.fact.post, w.postAt(facts.post.address)],
            ...(facts.post.answers ? [[view.stream ? creators.fact.channel : w.fact.answers, facts.post.answers]] : []),
          ]
        : []),
      [w.fact.locked, w.lockedBy(at(view.lockedAt), view.byAi ? w.byAi : (view.lockedBy ?? words.shell.left))],
      [w.fact.account, view.uploaderId],
      ...(facts
        ? [
            [w.fact.name, facts.name],
            [w.fact.address, facts.handle && words.shell.address(facts.handle)],
            [w.fact.phone, facts.phone],
            ...(facts.email ? [[w.fact.email, facts.email]] : []),
            [w.fact.paidWith, facts.paidWith],
            [w.fact.adultOn, facts.adultOn && day.format(new Date(facts.adultOn))],
            [w.fact.place, [facts.country, facts.region].filter(Boolean).join(", ")],
            [w.fact.joined, at(facts.joined)],
            ...facts.signIns.map(({ ip, from, at: began, seen }) => [
              w.fact.signIn,
              w.signIn(ip ?? w.unknown, from || w.unknown, at(began), at(seen)),
            ]),
          ]
        : []),
    ].map(([name, value]) => ({ name: name!, value: value || w.unknown })),
  );
  const text = $derived(known.map(({ name, value }) => `${name}: ${value}`).join("\n"));
  const reported = $derived(!!view.reportedAt || answer === "reported");
  const closed = $derived(!reported && (!!view.notHarmAt || !!answer));
  const outcomeOf = (now: NotHarm) =>
    view.destination && !taken
      ? creators.went[view.destination]
      : now === "back"
        ? w.back
        : now === "kept"
          ? w.kept
          : ofPost[now];
  /** The lock's own hide is all that keeps it from others, so that is still so. */
  const hidden = $derived(view.post?.back === "up" && !closed);
  /** A wrong call that isn't cleared yet, so a report can still take its place. */
  const clears = $derived(closed && !!facts && (!!answer || !!view.clearsAt));

  function hide() {
    for (const src of pictures) URL.revokeObjectURL(src);
    pictures = [];
    wrote = undefined;
  }
  $effect(() => hide);

  // Allow a slow connection more time for a clip.
  const post = (body: object) =>
    send("/api/staff/child-safety/" + view.id, { method: "POST", body }, ((url, init) =>
      fetch(url, {
        ...init,
        signal: AbortSignal.timeout(isClip ? 6 * WAIT_BUDGET_MS : WAIT_BUDGET_MS),
      })) as typeof fetch);
  const said = (status: number) =>
    status === 409 ? words.shell.changed : status === 429 ? words.shell.limited : words.failed;

  /** What a refusal says: another case about the same picture was reported, or this one was never opened. Any other has no words of its own. */
  async function refusal(response: Response) {
    const why =
      response.status === 409 && ((await response.json().catch(() => null)) as { result?: string } | null)?.result;
    return why === "already" ? w.already : why === "unseen" ? w.readFirst : said(response.status);
  }

  async function show() {
    if (busy) return;
    busy = "show";
    showProblem = "";
    try {
      const response = await post({ do: "show" });
      if (!response.ok)
        showProblem = response.status === 409 || response.status === 429 ? said(response.status) : w.showFailed;
      // Words are only ever text, so nothing in them is drawn, followed or run.
      else {
        if (view.post || view.stream) wrote = await response.text();
        else
          pictures = (
            isStills
              ? unpackStills(await response.arrayBuffer()).map(still => new Blob([still], { type: "image/jpeg" }))
              : [await response.blob()]
          ).map(file => URL.createObjectURL(file));
        // A clip counts once it plays: not every browser can play every kind.
        if (!isClip || isStills) seen = true;
      }
    } catch {
      showProblem = w.showFailed;
    }
    busy = undefined;
  }

  function open(event: MouseEvent, what: Ask) {
    problem = "";
    number = number.trim();
    // A number in the box says that it was reported, whatever is pressed.
    wrong = what === "not-harm" ? number && w.numberTyped : REPORT_NUMBER.test(number) ? "" : w.numberWrong;
    if (wrong) return;
    opener = event.currentTarget as HTMLElement;
    ask = what;
  }
  async function close() {
    ask = undefined;
    // The page behind the card is shut away until then.
    await tick();
    giveFocus(opener);
  }

  async function decide(what: Ask) {
    ask = undefined;
    busy = what;
    try {
      const response = await post(
        what === "report"
          ? { do: what, number }
          : { do: what, gone: view.post ? view.post.back === "kept" : view.pageGone },
      );
      if (!response.ok) problem = await refusal(response);
      else if (what === "report") answer = "reported";
      else ({ result: answer } = (await response.json()) as { result: NotHarm });
      if (answer && answer !== "reported") hide();
    } catch {
      problem = words.failed;
    }
    busy = undefined;
    await tick();
    giveFocus(problem ? opener : (outcome ?? opener));
  }
  /** The browser's own buttons on a clip don't hear a gamepad, whose press comes as a click that no person's pointer made. */
  function pressedByPad({ isTrusted, currentTarget: clip }: MouseEvent & { currentTarget: HTMLVideoElement }) {
    if (isTrusted) return;
    if (clip.paused)
      void playClip(
        clip,
        () => clip.isConnected,
        () => {},
      ).catch(() => {});
    else clip.pause();
  }
</script>

<!-- A browser can keep a left page to show again on Back, so it is left with no picture and no words on it. -->
<svelte:window onpagehide={hide} />

{#snippet tipNumber()}
  <TextField
    label={w.number}
    bind:value={number}
    autocomplete="off"
    error={wrong || undefined}
    oninput={() => (wrong = "")}
  />
  {#if problem}<FieldError text={problem} />{/if}
  <!-- The tip line is the main thing to press, and this waits, until there is a number. -->
  <Button
    wide
    variant={number.trim() ? "main" : "quiet"}
    state={busy === "report" ? "busy" : busy || !number.trim() ? "disabled" : "rest"}
    busyWord={words.shell.saving}
    onclick={event => open(event, "report")}
  >
    {w.done}
  </Button>
{/snippet}
<StaffPage
  title={words.rooms.child_safety}
  room="child_safety"
  back="/staff/child-safety"
  phase={reported ? "reported" : closed ? "closed" : "ready"}
  {onback}
  blocked={!!ask || closing}
>
  <h1>{thing}</h1>
  {#if hidden}<p><b>{view.byAi ? ofPost.hidden : ofPost.byStaff}</b></p>{/if}
  {#if view.post?.kind === "handle" && !closed}<p><b>{ofPost.address}</b></p>{/if}
  {#if view.stream && !closed}<p>{creators.noFile}</p>{/if}
  {#if view.pageGone && view.kind === "fan_clip" && !taken && !closed}<p>{creators.deleted}</p>{/if}
  {#if taken && !closed}<p><b>{w.takenLine}</b></p>{/if}
  <p class="rule">{w.rule}</p>
  {#if view.moving && !closed}<p role="status">{w.moving}</p>{/if}
  {#if !closed && !lost}
    <Tile title={w.picture}>
      {#if isStills}<p>{words.childSafety.ofStills.line}</p>{/if}
      {#if pictures.length || wrote !== undefined}
        {#if pictures.length && isClip && !isStills}
          <!-- svelte-ignore a11y_media_has_caption -->
          <video
            src={pictures[0]}
            aria-label={w.picture}
            controls
            tabindex="0"
            playsinline
            onclick={pressedByPad}
            onloadeddata={() => (seen = true)}
            onerror={() => {
              hide();
              showProblem = words.childSafety.ofClip.cantPlay;
            }}
          ></video>
        {:else}{#each pictures as src, i (i)}<img
              {src}
              alt={isStills ? words.childSafety.ofStills.still(i + 1) : w.picture}
              draggable="false"
            />{/each}{/if}
        {#if wrote !== undefined}<p class="wrote" dir="auto">{wrote}</p>{/if}
        <Button wide variant="quiet" onclick={hide}>{w.hide}</Button>
      {:else}
        <p class="hint">{w.showLine}</p>
        {#if showProblem}<FieldError text={showProblem} />{/if}
        <Button
          wide
          variant="quiet"
          state={busy === "show" ? "busy" : busy ? "disabled" : "rest"}
          busyWord={w.showing}
          onclick={show}
        >
          {w.show}
        </Button>
      {/if}
    </Tile>
  {/if}
  {#snippet side()}
    <div inert={!!ask || closing}>
      <Tile title={w.report}>
        {#if reported}
          <p bind:this={outcome} tabindex="-1" role="status">
            <b>
              {w.by(
                answer ? w.you : (view.reportedBy ?? words.shell.left),
                age(view.reportedAt ?? new Date(view.now).toISOString()),
              )}
            </b>
          </p>
          <p>{w.numberWas(view.reportNumber ?? number)}</p>
        {:else if closed}
          <p bind:this={outcome} tabindex="-1" role="status">
            <b>{answer && answer !== "reported" ? outcomeOf(answer) : w.closed(age(view.notHarmAt!))}</b>
          </p>
          {#if clears}
            <p>{w.late}</p>
            {@render tipNumber()}
          {/if}
        {:else}
          <p>{w.reportLine}</p>
          <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- The tip line's own site. -->
          <a class="go" href={TIP_LINE.address} target="_blank" rel="noopener noreferrer">{w.go}</a>
          <p class="hint">
            {w.newTab}
            <a href="tel:+{TIP_LINE.phone.replaceAll('-', '')}">
              <span>{w.call} <span class="phone">{TIP_LINE.phone}</span></span>
            </a>
          </p>
          {@render tipNumber()}
          {#if seen || lost}<Button
              wide
              variant="plain"
              state={busy === "not-harm" ? "busy" : busy ? "disabled" : "rest"}
              busyWord={words.shell.saving}
              onclick={event => open(event, "not-harm")}
            >
              {w.wrong}
            </Button>
          {:else}<p class="hint">{w.readFirst}</p>{/if}
        {/if}
      </Tile>
    </div>
    {#if reported && view.standing && facts}<CloseForGood
        id={view.id}
        account={view.uploaderId}
        name={facts.name}
        standing={view.standing}
        sample={start.sample?.close}
        bind:asking={closing}
      />{/if}
  {/snippet}
  {#snippet after()}
    <Tile title={w.facts}>
      <p class="hint">
        {!facts ? w.factsCleared : clears ? w.factsGo : reported || closed ? w.factsLine : w.factsOpen}
      </p>
      <CopyButton {text} label={w.copy} />
      <dl>
        {#each known as { name, value }, i (i)}<div>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>{/each}
      </dl>
    </Tile>
  {/snippet}
</StaffPage>
{#if ask}
  {@const what = ask}
  {@const after =
    view.destination && !taken
      ? creators.goes[view.destination]
      : view.post
        ? ofPost.after[view.post.back]
        : view.pageGone
          ? w.wrongGone
          : w.wrongLine}
  <ReasonCard
    title={what === "report" ? w.sure(number) : w.wrongSure}
    lead={what === "report" ? undefined : after}
    lines={what === "report" ? [...(closed ? [w.sureLate] : []), w.sureLine] : [w.wrongAsk, w.wrongClears]}
    go={what === "report" ? w.done : view.post?.back === "up" ? ofPost.putBack : w.wrong}
    onclose={close}
    onpick={() => decide(what)}
  />
{/if}

<style>
  /* The report makes this column taller than a sideways phone. Stuck in place, its last button could not be scrolled to. */
  :global(.staff[data-staff-room="child_safety"] aside) {
    position: static;
  }
  /* A control that takes the focus stays clear of the top row. */
  :global(.staff[data-staff-room="child_safety"] main :is(button, a, input)) {
    scroll-margin-block: calc(var(--top-row-height) + var(--space-2)) var(--space-2);
  }
  .rule {
    color: var(--coral-light);
    font-weight: var(--weight-strong);
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  img,
  video {
    display: block;
    width: 100%;
    max-height: 70vh;
    border-radius: var(--radius-field);
    background: var(--felt);
    object-fit: contain;
  }
  .wrote {
    font-size: var(--text-xl);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    user-select: none;
  }
  dl {
    display: grid;
    gap: var(--space-3);
    margin: 0;
  }
  dt {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
    user-select: text;
  }
  a {
    display: inline-grid;
    align-items: center;
    min-height: var(--target);
    color: var(--pay-light);
  }
  .phone {
    white-space: nowrap;
  }
  /* As wide as the other buttons here, and as big. */
  :global(.staff[data-staff-room="child_safety"] .copy) {
    justify-content: center;
    width: 100%;
    font-size: var(--text-lg);
  }
  .go {
    justify-items: center;
    padding: var(--space-2) var(--space-5);
    border-radius: var(--radius-button);
    background: var(--pay);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-lg) / var(--line-tight) var(--font-text);
    text-align: center;
    text-decoration: none;
  }
  p:focus {
    outline: none;
  }
</style>
