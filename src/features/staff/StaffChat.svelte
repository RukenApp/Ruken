<!-- One help chat (staff.html #chat1): what it's about, the chat, one box for the answer, and who else could take it. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickGetHelpWords } from "../../lib/words/gethelp/index.ts";
  import { pickHelpDeskWords } from "../../lib/words/helpdesk/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import ReasonCard from "./ReasonCard.svelte";
  import type { StaffChatView } from "./rooms/chats.browser.ts";
  import { pressTeam } from "./rooms/people.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { age, momentOf, visit } from "./views.ts";

  type Press = "take" | "answer" | "hand" | "close" | "open";
  /** For the catalogue. */
  interface Sample {
    answer?: string;
    says?: string;
    saving?: Press;
    closing?: true;
    saved?: true;
  }
  let {
    view,
    onback,
    onagain,
    sample,
  }: {
    view: StaffChatView;
    onback?: () => void;
    /** Reads the page again. */ onagain: () => Promise<void>;
    sample?: Sample;
  } = $props();
  const { locale } = getWords(),
    w = pickHelpDeskWords(locale),
    staff = pickStaffWords(locale),
    { reasons } = pickGetHelpWords(locale).report,
    start = untrack(() => sample);
  /** What a press answered with, until the page is read again. */
  let fresh = $state.raw<StaffChatView>();
  const now = $derived(fresh ?? view),
    draft = $derived(now.draft ?? "");
  let typed = $state<string | undefined>(start?.answer);
  const answer = $derived(typed ?? draft);
  let saving = $state<Press | "">(start?.saving ?? ""),
    wrong = $state(start?.says ?? ""),
    closing = $state(!!start?.closing),
    toast = $state({ message: "", bad: false });
  let top: HTMLElement,
    opener: HTMLElement | null = null;
  const waits = $derived(now.state === "waiting" || now.state === "back"),
    done = $derived(now.state === "fixed" || now.state === "closed");
  const stateOf = (press: Press) => (!saving ? "rest" : saving === press ? "busy" : "disabled");

  async function press(what: Press, more: object, said: string) {
    if (saving) return;
    [saving, wrong, toast] = [what, "", { message: "", bad: false }];
    const got = await pressTeam<StaffChatView>(
      "chats/" + view.id,
      "PUT",
      crypto.randomUUID(),
      { do: what, seen: now.messages.at(-1)?.id ?? "", ...more },
      staff,
    );
    if (got.now) fresh = got.now;
    else if (got.gone || got.late) {
      await onagain();
      fresh = undefined;
    }
    saving = "";
    closing = false;
    if (got.says) wrong = got.says;
    else {
      if (what === "answer") typed = undefined;
      toast = { message: said, bad: false };
    }
    await tick();
    if (!got.says) giveFocus(top, { preventScroll: true });
  }
  function send() {
    const words = answer.trim();
    if (words) void press("answer", { words }, w.sent);
    else wrong = w.empty;
  }
  async function shut() {
    closing = false;
    await tick();
    giveFocus(opener);
  }
</script>

{#snippet side()}
  <Tile title={w.person(now.name)}>
    {#if now.account}<Row icon="you" title={w.account} href={now.account} />{:else if now.name === null}<p>
        {w.gone}
      </p>{/if}
  </Tile>
  {#if !now.own && !done}
    <Tile title={w.hand}>
      <div class="stack">
        {#if now.taker !== "you"}<Button
            wide
            variant="quiet"
            state={stateOf("take")}
            busyWord={staff.shell.saving}
            onclick={() => press("take", {}, w.took)}
          >
            {w.take}
          </Button>{/if}
        {#each now.money as { id, name } (id)}<Button
            wide
            variant="quiet"
            state={stateOf("hand")}
            busyWord={staff.shell.saving}
            onclick={() => press("hand", { to: id }, w.handed(name))}
          >
            {w.money(name)}
          </Button>{/each}
        <Button
          wide
          variant="quiet"
          state={stateOf("close")}
          busyWord={staff.shell.saving}
          onclick={event => {
            opener = event.currentTarget as HTMLElement;
            closing = true;
          }}
        >
          {w.close}
        </Button>
        <small>{w.marks}</small>
      </div>
    </Tile>
  {/if}
{/snippet}

<StaffPage
  {onback}
  title={w.person(now.name)}
  tab={w.title + " - " + staff.shell.title}
  room="help"
  back="/staff/help"
  phase={saving ? "saving" : now.state}
  blocked={closing}
  {side}
>
  <div class="stack" tabindex="-1" bind:this={top}>
    <small>
      {[
        w.why[now.why],
        ...(now.since
          ? [w.waiting(age(now.since, now.now, locale))]
          : done || now.state === "answered"
            ? [w[now.state as "answered" | "fixed" | "closed"]]
            : []),
      ].join(" · ")}
    </small>
    {#if now.why === "danger" || now.why === "young" || now.why === "legal"}<p class="careful" data-careful={now.why}>
        <Icon name="info" size="small" />{w.careful[now.why]}
      </p>{/if}
    {#if now.taker && now.taker !== "you" && !done}<p class="careful" data-other>
        <Icon name="you" size="small" />{w.other(now.taker.name)}
      </p>{/if}
    <Tile title={w.soFar}>
      <p>{now.gist ?? w.noGist}</p>
      {#if now.gist}<small>{w.ai}</small>{/if}
    </Tile>
    <Tile title={w.chat}>
      <ol>
        {#each now.messages as message (message.id)}
          <li data-from={message.from}>
            <small>
              {message.from === "member"
                ? w.person(now.name)
                : message.from === "helper"
                  ? w.helper
                  : w.staff(message.name)} · {momentOf(message.at, locale)}
            </small>
            <p>{message.words}</p>
            {#if message.reported}<p class="reported">
                <b>{w.reported(reasons[message.reported.reason])}</b>{#if message.reported.note}<br />{message.reported
                    .note}{/if}
              </p>{/if}
          </li>
        {/each}
      </ol>
    </Tile>
    {#if now.own}<p>{w.own[now.own]}</p>
    {:else if done}<Button
        variant="quiet"
        state={stateOf("open")}
        busyWord={staff.shell.saving}
        onclick={() => press("open", {}, w.opened)}
      >
        {w.again}
      </Button>
      {#if wrong}<p role="alert">{wrong}</p>{/if}
    {:else}
      <Tile title={w.yours}>
        <div class="stack">
          {#if draft}<small data-draft>{answer === draft ? w.drafted : w.changed}</small>{/if}
          <TextArea
            label={w.write}
            hint={w.hint}
            most={now.most}
            disabled={!!saving}
            error={wrong || undefined}
            bind:value={() => answer, value => (typed = value)}
            oninput={() => (wrong = "")}
          />
          {#if draft && answer !== draft}<Button variant="link" onclick={() => (typed = undefined)}>
              {w.draft}
            </Button>{/if}
          <Button wide state={stateOf("answer")} busyWord={staff.shell.saving} onclick={send}>{w.send}</Button>
          <details open={start?.saved}>
            <summary>{w.saved}<Icon name="down" size="small" /></summary>
            <small>{w.savedLine}</small>
            {#each now.saved as one (one.title)}
              <div class="one">
                <b>{one.title}</b>
                <p>{one.words}</p>
                <Button
                  variant="quiet"
                  aria-label={w.insert + ": " + one.title}
                  onclick={() => {
                    typed = one.words;
                    wrong = "";
                  }}
                >
                  {w.insert}
                </Button>
              </div>
            {/each}
          </details>
        </div>
      </Tile>
    {/if}
    {#if !waits && now.next}<Button wide onclick={() => visit("/staff/help/" + now.next)}>{w.next}</Button>{/if}
  </div>
</StaffPage>
{#if closing}
  <ReasonCard
    title={w.closeSure}
    lines={[w.closeLine]}
    go={w.close}
    busyWord={saving === "close" ? staff.shell.saving : undefined}
    onpick={() => press("close", {}, w.closedNow)}
    onclose={shut}
  />
{/if}
{#if toast.message}<Toast
    message={toast.message}
    kind="plain"
    ongone={() => (toast = { message: "", bad: false })}
  />{/if}

<style>
  .stack {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
    min-width: 0;
  }
  .stack:focus {
    outline: none;
  }
  .careful {
    display: flex;
    gap: var(--space-2);
    align-items: start;
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
    box-shadow: inset 0 0 0 var(--line) var(--pay-light);
  }
  ol {
    display: grid;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li,
  .one {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-3);
    border-radius: var(--radius-box);
    background: var(--felt);
    overflow-wrap: anywhere;
  }
  li[data-from="member"] {
    box-shadow: inset 0 0 0 var(--thin-line) var(--wash);
  }
  li p,
  .one p {
    white-space: pre-line;
  }
  .reported {
    color: var(--coral-light);
  }
  [role="alert"] {
    color: var(--wrong);
  }
  details {
    display: grid;
  }
  .one {
    margin-top: var(--space-3);
    gap: var(--space-2);
  }
  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: var(--target-small);
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  details[open] summary :global(.icon) {
    transform: rotate(180deg);
  }
</style>
