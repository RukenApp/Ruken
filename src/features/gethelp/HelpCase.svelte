<!-- Xbox Game Pass tiles and the staff.html decision card -->
<script lang="ts">
  import { tick, untrack, type Snippet } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import TopRow from "../../lib/ui/TopRow.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { pickGetHelpWords } from "../../lib/words/gethelp/index.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import { reasons, type AnswerCase } from "./rules.ts";
  import { Refused, retryableSend } from "./request.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Phase =
    | "ready"
    | "confirming"
    | "deciding"
    | "decided"
    | "asking"
    | "locking"
    | "locked"
    | "waits"
    | "limited"
    | "conflict"
    | "failed";
  /** The lock for words that could harm a child, which staff hands in whole. */
  type Lock = {
    press: () => Promise<"locked" | "waits" | "gone" | "limited" | "failed">;
    button: Snippet<[state: "rest" | "busy" | "disabled", onclick: (event: MouseEvent) => void]>;
    /** Where it can't be locked yet: the id of what that says to do, which describes the buttons. */ warned?: string;
    /** Asks first. */ card: Snippet<[yes: () => void, no: () => void]>;
    /** What the card that takes the message down says of it. */ stop: string;
    /** Said once it is locked, or once it is hidden and the Owner gets it later. */ done: Record<
      "locked" | "waits",
      string
    >;
  };
  let {
    view,
    initial = "ready",
    onback,
    buttons,
    finding,
    lock,
  }: {
    view: AnswerCase;
    initial?: Phase;
    onback?: () => void;
    buttons?: Snippet;
    /** What the staff AI found, which staff hands in. */
    finding?: Snippet;
    lock?: Lock;
  } = $props();
  const stop = $props.id();
  const { locale } = getWords(),
    w = pickStaffWords(locale),
    help = pickGetHelpWords(locale);
  const choices = reasons.map(value => ({ value, title: help.report.reasons[value] }));
  const said = w.messageCase,
    done = $derived(view.from === "player" ? said : w);
  const post = retryableSend();
  const start = untrack(() => initial);
  let phase = $state<Phase>(start),
    taking = $state(start === "confirming" || start === "failed");
  let language = $state(false),
    hidden = $state(start === "decided"),
    reason = $state(start === "failed" ? "scam" : "");
  const busy = $derived(phase === "deciding" || phase === "locking");
  /** What was decided. The buttons that held the focus are gone, so it takes it. */
  let result = $state<HTMLElement>(),
    opener: HTMLElement | undefined;
  async function decide() {
    if (busy || (taking && !reason)) return;
    phase = "deciding";
    try {
      const response = await post(
        "staff/help/" + view.id,
        taking ? { decision: "take_down", reason } : { decision: "leave" },
      );
      hidden = (await response.json()).hidden;
      phase = "decided";
      taking = false;
    } catch (no) {
      phase = no instanceof Refused && no.status === 409 ? "conflict" : "failed";
      if (phase === "conflict") taking = false;
    }
    await tick();
    giveFocus(result);
  }
  function askLock({ currentTarget }: MouseEvent) {
    opener = currentTarget as HTMLElement;
    phase = "asking";
  }
  async function answerLock(yes: boolean) {
    phase = yes ? "locking" : "ready";
    if (yes) {
      const came = await lock!.press();
      phase = came === "gone" ? "conflict" : came;
    }
    // The page behind the card is shut away until then.
    await tick();
    giveFocus(result ?? opener);
  }
</script>

<div class="staff rk-solid" data-plain data-staff-room="reports" data-state={phase} data-help-case>
  <div inert={taking || phase === "asking"}>
    <TopRow title={w.reports} {onback} {buttons} onlanguage={() => (language = true)} />
    <main>
      <div>
        <h1>{said[view.from]} · {view.game.name}</h1>
        <Tile title={view.from === "player" ? said.playerBy(view.by) : w.by(view.by)}>
          <p>{view.message.words}</p>
          {#if view.account}<div><Row icon="you" title={w.openAccount} href={view.account} /></div>{/if}
        </Tile>
        {#if view.before.length}
          <Tile title={w.before}>
            {#each view.before as message (message.id)}
              <article>
                <b>{message.fromMaker ? w.maker : w.player}</b>
                {#if message.hidden}<strong>
                    {message.checking
                      ? help.thread.checking
                      : message.fromMaker
                        ? help.thread.hidden
                        : help.thread.hiddenMessage}
                  </strong>{/if}
                {#if message.words !== null}<p>{message.words}</p>{/if}
              </article>
            {/each}
          </Tile>
        {/if}
        <Tile title={w.reports}>
          {#each reasons.filter(key => view.reasons[key]) as key (key)}
            <p>{help.report.reasons[key]} · {w.count(view.reasons[key])}</p>
          {/each}
        </Tile>
        {#if view.notes.length}
          <Tile title={w.notes}>
            {#each view.notes as note, i (i)}<p>{note}</p>{/each}
          </Tile>
        {/if}
      </div>
      <aside>
        {@render finding?.()}
        <Tile title={view.own ? w.notCall : w.call}>
          {#if phase === "decided" || phase === "locked" || phase === "waits" || phase === "conflict"}
            <p role="status" tabindex="-1" bind:this={result}>
              {phase === "conflict"
                ? w.conflict
                : phase === "locked" || phase === "waits"
                  ? lock?.done[phase]
                  : hidden
                    ? done.removed
                    : done.left}
            </p>
            <a href={resolve("/staff/reports")}>{w.reports}</a>
          {:else if view.own}<p>{w.own[view.own]}</p>
          {:else}
            {#if (!taking && phase === "failed") || phase === "limited"}<p role="alert">
                {phase === "limited" ? w.shell.limited : w.failed}
              </p>{/if}
            {@render lock?.button(phase === "locking" ? "busy" : busy ? "disabled" : "rest", askLock)}
            <Button
              wide
              aria-describedby={lock?.warned}
              state={phase === "locking" ? "disabled" : busy ? "busy" : "rest"}
              onclick={decide}
            >
              {w.leave}
            </Button>
            <Button
              wide
              aria-describedby={lock?.warned}
              variant="quiet"
              state={busy ? "disabled" : "rest"}
              onclick={() => {
                taking = true;
                phase = "confirming";
              }}
            >
              {w.down}
            </Button>
          {/if}
        </Tile>
      </aside>
    </main>
  </div>
  {#if taking}
    <Card
      open
      scrolls
      look="solid"
      title={w.down}
      onlanguage={() => (language = true)}
      onclose={() => {
        taking = false;
        if (!busy) phase = "ready";
      }}
    >
      <div class="help-reasons" inert={busy}>
        {#if view.from === "player"}<p>{said.downLine}</p>{/if}
        <p>{w.reason}</p>
        <ChoiceList label={w.reason} {choices} bind:value={reason} />
      </div>
      {#snippet actions()}
        {#if lock}<p class="harm" id={stop}>{lock.stop}</p>{/if}
        {#if phase === "failed"}<p role="alert">{w.failed}</p>{/if}
        <Button
          wide
          aria-describedby={lock && stop}
          variant="danger"
          state={busy ? "busy" : !reason ? "disabled" : "rest"}
          onclick={decide}
        >
          {w.down}
        </Button>
      {/snippet}
    </Card>
  {/if}
  {#if phase === "asking"}{@render lock?.card(
      () => answerLock(true),
      () => answerLock(false),
    )}{/if}
  {#if language}<LanguagePicker bind:open={language} />{/if}
</div>

<style>
  .staff {
    --top-width: calc(var(--game-width) - 2 * var(--edge));
    min-height: 100dvh;
    background: var(--felt);
    color: var(--chalk);
    overflow-wrap: anywhere;
  }
  main,
  main > div,
  aside,
  .help-reasons {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
    align-items: start;
  }
  main {
    max-width: var(--game-width);
    margin: auto;
    padding: var(--space-3) var(--edge) var(--space-7);
  }
  p,
  h1 {
    margin: 0;
    white-space: pre-wrap;
  }
  h1 {
    font: var(--weight-text) var(--title-md)/var(--line-tight) var(--font-display);
  }
  a {
    color: var(--pay-light);
    display: flex;
    align-items: center;
    min-height: var(--target);
  }
  [role="alert"] {
    color: var(--wrong);
  }
  .harm {
    color: var(--coral-light);
    font-weight: var(--weight-strong);
    line-height: var(--line-tight);
  }
  [role="status"]:focus {
    outline: none;
  }
  .staff :global(.tile .quiet) {
    background: var(--felt);
  }
  @media (min-width: 48rem) {
    main {
      grid-template-columns: minmax(0, 5fr) minmax(18rem, 3fr);
    }
    aside {
      position: sticky;
      top: calc(var(--top-row-height) + var(--space-3));
    }
  }
</style>
