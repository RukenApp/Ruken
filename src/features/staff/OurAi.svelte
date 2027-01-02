<!-- Our AI (staff.html #ourai and #disq): what it may cost, the five calls people check each week, who answers, and what it does
     and never does. Reference: Xbox Game Pass tiles, and its one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import ProgressBar from "../../lib/ui/ProgressBar.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { reasonsFor } from "../checks/checks.browser.ts";
  import type { Shut } from "../looks/looks.browser.ts";
  import type { Stopped } from "../record/record.browser.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import AskCard from "./AskCard.svelte";
  import KeepClear from "./KeepClear.svelte";
  import { centsIn, type OurAiView, type Spot } from "./rooms/ai.browser.ts";
  import { pressTeam, WHY_LONGEST } from "./rooms/people.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { dayOf, dollars, pageReasons, serviceLine, visit } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Rest = NonNullable<OurAiView["rest"]>;
  /** `limit`, `ask` for a higher one, or the id of the call somebody disagrees with. */
  interface Sample {
    asking?: string;
    typed?: string;
    saving?: string;
    says?: string;
    wrong?: string;
    said?: string;
  }
  let {
    view,
    onback,
    onagain,
    sample,
  }: {
    view: OurAiView;
    onback?: () => void;
    /** Reads the room again. */ onagain: () => Promise<void>;
    /** For the catalogue. */ sample?: Sample;
  } = $props();
  const { locale, moderation } = getWords(),
    staff = pickStaffWords(locale),
    { ai: w, shell } = staff,
    services = staff.setUp.up;
  const start = untrack(() => sample);
  let now = $derived(view),
    asking = $state(start?.asking),
    typed = $state(start?.typed ?? ""),
    amount = $state(""),
    answering = $state(false),
    language = $state(false);
  /** Which press is on its way: `limit`, `ask`, `again` and what stopped, or `yes` or `no` and the call's id. */
  let saving = $state(start?.saving ?? "");
  /** Why the last press changed nothing. It shows in the card, or on the call it was about. */
  let says = $state(start?.says ?? ""),
    wrong = $state(start?.wrong ?? ""),
    field = $state(""),
    toast = $state({ message: start?.said ?? "", bad: false });
  const rest = $derived(now.rest),
    done = $derived(now.spots.filter(({ agreed }) => agreed !== null).length);
  const about = $derived(now.spots.find(({ id }) => id === asking));

  const nameOf = ({ thing }: Spot) => (thing ? staff.queue.kinds[thing.kind] + " · " + thing.name : w.spot.gone);
  const saidOf = ({ said, would, at }: Spot) =>
    [
      staff.finding[would][said.state === "unsure" ? "unsure" : said.verdict],
      staff.finding[said.state],
      dayOf(at, locale),
    ].join(" · ");
  const sentIn = Object.fromEntries(reasonsFor("files").map(({ code, staff }) => [code, staff])),
    onPage = pageReasons(locale);
  /** Why the AI said it, in the words its case has. A code nobody has words for says nothing. */
  function whyOf({ said: { saw }, would, thing }: Spot) {
    const own =
      would === "game" ? sentIn : thing?.kind === "page" ? onPage : thing?.kind === "game" ? moderation.reasons : {};
    const known: Record<string, string> = { ...moderation.reasons, ...staff.reasons, ...own };
    return Object.hasOwn(known, saw) ? known[saw] : undefined;
  }
  const stateOf = (name: string) => (saving === name ? "busy" : saving ? "disabled" : "rest");
  /** A page costs so little that what was spent can be under a cent, which isn't nothing. */
  const spentOnPages = (cents: number) =>
    cents > 0 && cents < 1 ? w.pages.under(dollars(1, locale)) : w.pages.spent(dollars(Math.round(cents), locale));
  const count = (n: number) => new Intl.NumberFormat(locale).format(n);
  const inNumbers = (cents: number) => (cents / 100).toFixed(cents % 100 ? 2 : 0);

  function open(what: string, words = "") {
    if (saving) return;
    [asking, typed, says, field, wrong, toast] = [what, words, "", "", "", { message: "", bad: false }];
  }
  const close = () => {
    asking = undefined;
  };

  /** Sends one press. `isDone` reads the room that comes back, as a press whose answer was lost was kept all the same. */
  async function press(
    name: string,
    path: string,
    body: object,
    isDone: (now: OurAiView) => boolean,
    method: "PUT" | "POST" = "PUT",
  ) {
    if (saving) return false;
    [saving, says, wrong, toast] = [name, "", "", { message: "", bad: false }];
    const answer = await pressTeam<OurAiView>("ai/" + path, method, crypto.randomUUID(), body, staff);
    saving = "";
    if (!answer.now) {
      if (answer.gone) visit("/staff/ai");
      says = answer.says;
      return false;
    }
    now = answer.now;
    // The card was about the room as it was.
    asking = undefined;
    if (isDone(answer.now)) return true;
    says = answer.says ?? "";
    return false;
  }

  async function check(id: string, agreed: boolean) {
    const why = typed.trim();
    if (!agreed && !why) return void (field = shell.noWhy);
    const kept = await press(
      (agreed ? "yes " : "no ") + id,
      "spot/" + id,
      { agreed, ...(!agreed && { why }) },
      ({ spots }) => spots.find(one => one.id === id)?.agreed === agreed,
    );
    if (!kept) wrong = asking ? "" : id;
    if (asking) return;
    await tick();
    // The buttons are gone once there is an answer, so the answer takes the focus.
    giveFocus(document.querySelector<HTMLElement>(`[data-spot="${id}"] :is([role="status"], button[data-agree])`));
  }

  async function setLimit() {
    const cents = centsIn(typed),
      was = rest!.limit;
    if (cents === null) return void (field = w.limit.wrong);
    if (cents === was) return close();
    const kept = await press("limit", "limit", { cents, was }, ({ rest }) => rest?.limit === cents);
    if (asking) return;
    toast = { message: kept ? w.limit.saved : says, bad: !kept };
    await toLimit();
  }
  const toLimit = async () => {
    await tick();
    giveFocus(document.querySelector<HTMLElement>("[data-limit]"));
  };

  async function tryAgain(what: Stopped) {
    const kept = await press(
      "again " + what,
      "again",
      { what },
      ({ rest }) => !!rest && !rest.stopped.includes(what),
      "POST",
    );
    toast = { message: kept ? w.stopped.started : says, bad: !kept };
    // The button is gone once it works.
    if (kept) await toLimit();
  }

  /** A Lead asks the Owner for more. */
  async function askMore() {
    const cents = centsIn(amount),
      was = rest!.limit,
      why = typed.trim();
    if (cents === null || cents <= was) return void (says = cents === null ? w.limit.wrong : w.limit.higher);
    if (!why) return void (says = shell.noWhy);
    const kept = await press(
      "ask",
      "limit",
      { cents, was, why },
      ({ rest }) => !!rest?.asks.some(ask => ask.mine && ask.cents === cents),
      "POST",
    );
    if (asking) return;
    toast = { message: kept ? w.limit.asked : says, bad: !kept };
    await toLimit();
  }
</script>

{#snippet facts(rows: { title: string; line: string }[])}<div>
    {#each rows as { title, line } (title)}<Row {title} {line} />{/each}
  </div>{/snippet}
<!-- That nothing checks new posts is the first thing in the first card, and is said there alone. -->
{#snippet shutLine(why: Shut)}<p data-shut><b>{staff.desk.shut.title}</b><br />{staff.desk.shut[why]}</p>{/snippet}
{#snippet posts({ looks, stopped, owner }: Rest)}
  <Tile title={w.looks.title} more={owner ? w.looks.switches : w.looks.see} onmore={() => visit("/staff/set-up")}>
    {#if looks.on}
      {#if looks.shut && !stopped.length}{@render shutLine(looks.shut)}{/if}
      {@render facts([
        { title: w.looks.today, line: w.looks.counts(count(looks.paid), count(looks.free)) },
        { title: w.looks.missed, line: count(looks.missed) },
        {
          title: w.looks.agreed,
          line: looks.of ? w.looks.agreedLine(count(looks.agreed), count(looks.of)) : w.looks.none,
        },
        ...(looks.hides === "on" || looks.hid
          ? [{ title: w.looks.hid, line: w.looks.hidLine(count(looks.hid), count(looks.back)) }]
          : []),
      ])}
      {#if looks.hides === "stopped"}<p data-hides="stopped">
          {w.looks.hidesStopped}{#if owner}{" " + w.looks.hidesAgain}{/if}
        </p>{/if}
    {:else}<p>{w.looks.off}</p>{/if}
  </Tile>
{/snippet}

<KeepClear />
<StaffPage
  {onback}
  title={w.title}
  room="ai"
  back="/staff/desk"
  phase={asking || answering ? "asking" : saving ? "saving" : "ready"}
  blocked={!!asking}
>
  <div class="tiles">
    {#if rest}
      {#if rest.stopped.length}
        <Tile title={w.stopped.title}>
          {#if rest.looks.shut}{@render shutLine(rest.looks.shut)}{/if}
          {#each rest.stopped as what (what)}
            <p id="stopped-{what}" data-stopped={what}>
              {w.stopped[what]}{#if what === "words" && rest.looks.on && !rest.looks.shut}{w.stopped
                  .goesOn}{/if}{#if what === "rest_money" && rest.owner}{" " + w.stopped.credit}{/if}
            </p>
            {#if rest.owner}<Button
                wide
                variant="quiet"
                aria-describedby="stopped-{what}"
                state={stateOf("again " + what)}
                busyWord={shell.saving}
                onclick={() => tryAgain(what)}
              >
                {w.stopped.again[what]}
              </Button>{/if}
          {/each}
          {#if !rest.owner}<small>{w.stopped.ownerOnly}</small>{/if}
        </Tile>
      {:else if rest.looks.shut}{@render posts(rest)}{/if}
      <Tile title={w.month}>
        <p>{w.spent(dollars(rest.spent, locale), dollars(rest.limit, locale))}</p>
        {#if rest.held}<small>{w.held(dollars(rest.held, locale))}</small>{/if}
        {#if rest.limit}<ProgressBar label={w.month} value={(rest.spent + rest.held) / rest.limit} />{/if}
        {#if rest.state === "none"}<p>{w.limit.none}</p>
        {:else if rest.state !== "fine"}<b>{w.limit[rest.state]}</b>
          <p>
            {rest.state === "reached"
              ? w.limit.reachedLine
              : rest.state === "today"
                ? w.limit.todayLine
                : w.limit.closeLine}
          </p>{/if}
        {#if rest.looks.on && rest.looks.out}<p>
            {w.looks.out}{#if !rest.looks.shut}{" " + w.looks.outFree}{/if}
          </p>
        {:else if (rest.state === "reached" || rest.state === "today") && rest.looks.on && !rest.looks.shut}<p>
            {w.looks.free}
          </p>{/if}
        {#if rest.owner}<Button wide variant="quiet" data-limit onclick={() => open("limit", inNumbers(rest.limit))}>
            {w.limit.raise}
          </Button>
        {:else}
          <!-- Raising a limit that nobody is near helps nothing. The focus still has somewhere to go after an answer. -->
          {@const asks = rest.state !== "fine"}
          <small data-limit={asks || rest.asks.length ? undefined : ""} tabindex="-1">{w.limit.ownerOnly}</small>
          {#if asks && !rest.asks.length}<Button
              wide
              variant="quiet"
              data-limit
              onclick={() => {
                amount = "";
                open("ask");
              }}
            >
              {w.limit.ask}
            </Button>{/if}
        {/if}
      </Tile>
      {#each rest.asks as ask (ask.id)}
        <div data-limit tabindex="-1">
          <AskCard
            {ask}
            now={rest.now}
            blocked={!!asking}
            bind:asking={answering}
            onanswered={async ({ said, done }) => {
              if (done) now = { ...now, rest: { ...rest, asks: rest.asks.filter(({ id }) => id !== ask.id) } };
              toast = { message: said, bad: !done };
              // One that was refused can still wait, and only the room itself says so.
              await onagain();
              void toLimit();
            }}
          />
        </div>
      {/each}
      {#if !rest.looks.shut || rest.stopped.length}{@render posts(rest)}{/if}
    {/if}
    <Tile title={w.spot.title}>
      {#if now.spots.length}
        <p>{done === now.spots.length ? w.spot.all : w.spot.line}</p>
        <small>{w.spot.done(done, now.spots.length)}</small>
        {#each now.spots as spot (spot.id)}
          <article
            data-spot={spot.id}
            data-state={spot.agreed === null ? "open" : spot.agreed ? "agreed" : "disagreed"}
            aria-labelledby="spot-{spot.id}"
          >
            <b id="spot-{spot.id}">{nameOf(spot)}</b>
            {#if spot.thing?.words}<p class="words">{spot.thing.words}</p>{/if}
            {#if spot.thing?.changed}<small>{w.spot.changed}</small>{/if}
            <small><b>{w.spot.said}</b> {saidOf(spot)}</small>
            {#if whyOf(spot)}<small><b>{staff.finding.saw}:</b> {whyOf(spot)}</small>{/if}
            {#if wrong === spot.id}<FieldError text={says} />{/if}
            {#if spot.agreed !== null}<p role="status" tabindex="-1">
                {spot.agreed ? w.spot.agreed : w.spot.disagreed}
              </p>
            {:else if spot.own}<p>{staff.own[spot.own]}</p>{/if}
            {#if (spot.agreed === null && !spot.own) || spot.thing?.href}
              <div class="buttons">
                {#if spot.thing?.href}<Button
                    variant="quiet"
                    aria-describedby="spot-{spot.id}"
                    onclick={() => visit(spot.thing!.href!)}
                  >
                    {shell.open}
                  </Button>{/if}
                {#if spot.agreed === null && !spot.own}
                  <!-- The two answers stay side by side, whatever else has to move to a line of its own. -->
                  <div class="answers">
                    <Button
                      variant="quiet"
                      data-agree
                      aria-describedby="spot-{spot.id}"
                      state={stateOf("yes " + spot.id)}
                      busyWord={shell.saving}
                      onclick={() => check(spot.id, true)}
                    >
                      {w.spot.agree}
                    </Button>
                    <Button
                      variant="quiet"
                      aria-describedby="spot-{spot.id}"
                      state={saving ? "disabled" : "rest"}
                      onclick={() => open(spot.id)}
                    >
                      {w.spot.disagree}
                    </Button>
                  </div>
                {/if}
              </div>
            {/if}
          </article>
        {/each}
      {:else}<p>{w.spot.none}</p>{/if}
      {#if rest}<p data-disagreed>{rest.checked ? w.disagreed(rest.disagreed, rest.checked) : w.noChecks}</p>{/if}
    </Tile>
    {#if rest}
      <Tile title={w.now}>
        {@render facts([
          { title: w.pages.title, line: `${w.pages[rest.pages.answers]}. ${spentOnPages(rest.pages.cents)}` },
          ...(["decisions", "writer"] as const).map(name => ({
            title: services[name],
            line: serviceLine(name, rest.answers[name], services),
          })),
        ])}
      </Tile>
      <Tile title={w.quick.title}>
        {@render facts([
          w.quick.games,
          w.quick.reports,
          rest.pictures ? w.quick.media : { ...w.quick.media, title: w.quick.links },
        ])}
      </Tile>
      <Tile title={w.alone.title} more={w.switches} onmore={() => visit("/staff/set-up")}>
        <p>
          {w.alone.line}
          {rest.pictures ? w.alone.holds.media : w.alone.holds.links}
          {#if rest.looks.on && !rest.looks.shut}{w.alone.harm + " "}{#if rest.looks.hides === "on"}{w.alone.bad +
                " "}{/if}{/if}{#if rest.pages.answers === "working" || rest.pages.answers === "practice"}{w.alone
              .pages + " "}{/if}{w.alone.else}
        </p>
      </Tile>
      <Tile title={w.writes.title}>{@render facts([w.writes.brief, w.writes.how])}</Tile>
      <Tile title={w.never.title} more={w.see} onmore={() => visit("/staff/record?show=ai")}>
        <p>{w.never.line}</p>
        <p>{w.every}</p>
      </Tile>
    {/if}
  </div>
</StaffPage>
{#if asking}
  <Card
    open
    scrolls
    beside={asking !== "limit"}
    look="solid"
    title={about ? w.spot.disagree : asking === "ask" ? w.limit.ask : w.limit.raise}
    busy={!!saving}
    holdsWords={(!!about || asking === "ask") && !!typed.trim()}
    onlanguage={() => (language = true)}
    onclose={close}
  >
    {#if about}
      <p>
        <b>{nameOf(about)}</b><br />{w.spot.said}
        {saidOf(about)}{#if whyOf(about)}<br />{staff.finding.saw}: {whyOf(about)}{/if}
      </p>
      <div data-typing-field>
        <TextArea
          label={w.spot.question}
          hint={w.spot.hint}
          rows={3}
          most={WHY_LONGEST}
          disabled={!!saving}
          bind:value={typed}
          oninput={() => (field = "")}
          error={field || undefined}
        />
      </div>
    {:else if asking === "ask"}
      <p>{w.limit.closeLine}</p>
      <TextField
        label={w.limit.label}
        inputmode="decimal"
        autocomplete="off"
        disabled={!!saving}
        bind:value={amount}
        oninput={() => (says = "")}
      />
      <TextArea
        label={w.limit.askWhy}
        hint={shell.inRecord}
        rows={3}
        most={WHY_LONGEST}
        disabled={!!saving}
        bind:value={typed}
        oninput={() => (says = "")}
      />
    {:else}
      <p>{w.limit.closeLine}</p>
      <div data-typing-field>
        <TextField
          label={w.limit.label}
          inputmode="decimal"
          autocomplete="off"
          disabled={!!saving}
          bind:value={typed}
          oninput={() => (field = "")}
          error={field || undefined}
        />
      </div>
    {/if}
    {#snippet actions()}
      {#if says}<FieldError text={says} />{/if}
      <Button
        wide
        state={saving ? "busy" : "rest"}
        busyWord={shell.saving}
        onclick={() => (about ? check(about.id, false) : asking === "ask" ? askMore() : setLimit())}
      >
        {about ? w.spot.send : asking === "ask" ? w.limit.ask : w.limit.save}
      </Button>
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}
{#if toast.message}<Toast
    message={toast.message}
    kind={toast.bad ? "note" : "plain"}
    stays={!!start?.said}
    ongone={() => (toast = { message: "", bad: false })}
  />{/if}

<style>
  .tiles {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  /* A control that takes the focus stays clear of the top row, and of a message at the foot while one shows. */
  .tiles :global(:is(button, a, [role="status"])) {
    scroll-margin-block: calc(var(--top-row-height) + var(--space-2)) var(--space-3);
  }
  :global(body:has(.toast)) .tiles {
    padding-bottom: calc(var(--toast-bottom) + 2 * var(--target));
  }
  :global(body:has(.toast)) .tiles :global(:is(button, a)) {
    scroll-margin-bottom: calc(var(--toast-bottom) + 2 * var(--target));
  }
  /* A sideways phone has little room between the two, so the message sits right at the foot. */
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    :global(body:has([data-staff-room="ai"])) {
      --toast-bottom: var(--space-3);
    }
    :global(body:has(.toast)) .tiles :global(:is(button, a)) {
      scroll-margin-bottom: calc(var(--toast-bottom) + var(--target) + var(--space-2));
    }
  }
  article {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
    padding-top: var(--space-3);
    border-top: var(--thin-line) solid var(--wash);
    overflow-wrap: anywhere;
  }
  b {
    font-weight: var(--weight-strong);
  }
  .words {
    white-space: pre-wrap;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .answers {
    display: flex;
    gap: var(--space-2);
  }
  [data-shut] b {
    color: var(--coral-light);
  }
  [role="status"]:focus,
  [data-limit]:focus {
    outline: none;
  }
</style>
