<!-- The App Store's Payments and reports, studio.html#statement -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import { downloadStatement } from "./download.ts";
  import Button from "../../../lib/ui/Button.svelte";
  import FailedState from "../../../lib/ui/FailedState.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import { heldId, QUESTION_DAYS, type StatementPage } from "../../money/money.browser.ts";
  import type { About } from "./ask.ts";
  import Asked from "./Asked.svelte";
  import Asking from "./Asking.svelte";
  import { lineTitle, lineWords, moneyFormat, partGoes, statementLede } from "./written.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";

  type Saved = "saved" | "failed" | null;
  let {
    statement,
    trying = false,
    onretry,
    onasked = async () => {},
    sample = null,
  }: {
    /** Null when it didn't load. */
    statement: StatementPage | null;
    trying?: boolean;
    onretry?: () => void;
    /** Reads the statement again, with the question that was just sent. */ onasked?: () => Promise<void>;
    /** For the catalogue: what became of the last file. */
    sample?: Saved;
  } = $props();
  const { locale } = getWords(),
    all = pickMoneyWords(locale),
    { statement: w, ask } = all,
    f = moneyFormat(locale);
  let saving = $state(false),
    saved = $state<Saved>(untrack(() => sample));
  /** The line someone asks about, while its card is open. */
  let about = $state.raw<About>(),
    heading = $state<HTMLElement>();

  const name = (person: string | null) => person ?? w.left;
  /** A game's name is only needed when there is more than one. One whose name is gone counts too. */
  const games = $derived(new Set(statement?.lines.flatMap(({ gameId, game }) => gameId ?? game ?? [])).size > 1);
  const gameName = (id: string) => statement?.lines.find(line => line.gameId === id)?.game ?? all.pool.game;
  const beforePool = $derived(
    statement?.lines.reduce((sum, line) => (line.key.startsWith("creators") ? sum : sum + line.cents), 0) ?? 0,
  );

  const asked = (key: string) => statement?.questions.filter(({ line }) => line === key) ?? [];
  /** Held money that isn't held any more is on no other page, so what was asked about it is here. */
  const held = $derived(statement?.questions.filter(({ line }) => heldId(line)) ?? []);
  async function save() {
    if (!statement || saving) return;
    saving = true;
    saved = null;
    try {
      await downloadStatement(resolve("/studio/money/statements/[statement=id]/file", { statement: statement.id }));
      saved = "saved";
    } catch {
      saved = "failed";
    } finally {
      saving = false;
    }
  }
</script>

{#snippet go(line: string, title: string, cents: number)}
  {#if statement?.mayAsk && asked(line).every(({ answer }) => answer !== null)}
    <Button
      variant="link"
      aria-label={ask.about(title)}
      onclick={() => (about = { statement: statement.id, line, title, amount: f.price(cents) })}
    >
      {ask.go}
    </Button>
  {/if}
{/snippet}

<RoomTop href="/studio/money" before={statement ? name(statement.studio) : ""} label={all.title} say={all.back} />
<section
  class="studio rk-solid"
  data-statement={statement ? "ready" : "failed"}
  data-state={!statement ? "failed" : saving ? "busy" : "ready"}
>
  {#if !statement}
    <h1>{all.title}</h1>
    <FailedState title={w.failed} line={all.connection} {trying} {onretry} />
  {:else}
    <div class="group">
      <h1 bind:this={heading} tabindex="-1">{f.monthYear(statement.month)}</h1>
      <p class="hint">{statementLede(statement, all, f)}</p>
    </div>
    <div class="panel group">
      <h2>{w.made(name(statement.studio))}</h2>
      <ul>
        {#each statement.lines as line (line.key)}
          {@const { title, more } = lineWords(line, all, f)}
          <li class="asks" data-line="plain">
            {#snippet inside()}
              <span>
                {title}{#if games && line.game}<span class="hint game">{line.game}</span>{/if}
              </span>
              <strong>{f.price(line.cents)}</strong>
            {/snippet}
            {#if more}
              <details>
                <summary class="line">
                  {@render inside()}<span class="turns"><Icon name="down" size="small" /></span>
                </summary>
                <p class="hint">{more}</p>
                {#if line.creators}
                  {@const part = line.creators.percent}
                  {#if line.creators.games.reduce((sum, game) => sum + Math.floor((Math.max(0, game.madeCents) * part) / 100), 0) > Math.floor((Math.max(0, beforePool) * part) / 100)}
                    <p>{all.pool.limited(f.percent(part))}</p>
                  {/if}
                  {#each line.creators.games as game (game.gameId)}
                    <div class="split"><span>{gameName(game.gameId)}</span><strong>{f.price(game.cents)}</strong></div>
                  {/each}
                {/if}
              </details>
            {:else}<div class="line">{@render inside()}</div>{/if}
            {@render go(line.key, games ? lineTitle(line, all, f) : title, line.cents)}
            <Asked questions={asked(line.key)} />
          </li>
        {/each}
        <li class="line total" data-total>
          <strong>{w.total(name(statement.studio))}</strong><strong>{f.price(statement.cents)}</strong>
        </li>
      </ul>
      {#if statement.finalOn && !statement.mayAsk}<p class="hint">{ask.late(QUESTION_DAYS)}</p>{/if}
    </div>
    <div class="panel group" data-shared>
      <h2>{w.shared}</h2>
      {#if statement.cents < 0}<p class="hint">{w.below}</p>{/if}
      <ul>
        {#each statement.people as person (person.key)}
          {@const where = partGoes(person, !!statement.paid, all)}
          {@const title = w.person(
            person.you ? w.you(name(person.name)) : name(person.name),
            f.percent(person.percent),
          )}
          <li class="asks">
            <div class="line">
              <div>
                <span>{title}</span>
                {#if where}<p class="hint">{where}</p>{/if}
              </div>
              <strong>{f.price(person.cents)}</strong>
            </div>
            {@render go(person.key, title, person.cents)}
            <Asked questions={asked(person.key)} />
          </li>
        {/each}
      </ul>
      {#if statement.fake}<p data-fake>{all.held.fake(f.price(statement.fake))}</p>{/if}
      <div>
        <Button
          variant="quiet"
          state={saving ? "busy" : saved === "failed" ? "failed" : "rest"}
          busyWord={w.saving}
          onclick={save}
        >
          <Icon name="dl" size="small" />{w.save}
        </Button>
      </div>
    </div>
    {#if held.length}
      <div class="panel group" data-asked-held>
        <h2>{ask.heldMoney}</h2>
        <Asked questions={held} />
      </div>
    {/if}
  {/if}
</section>

<Asking bind:about {onasked} heading={() => heading} />
{#if saved}
  {#key saved}<!-- Only the browser knows when the file is there. --><Toast
      message={saved === "saved" ? w.saving : w.saveFailed}
      kind={saved === "saved" ? "plain" : "note"}
      stays={sample !== null}
    />{/key}
{/if}

<style>
  /* A month's name starts small in some languages. */
  h1::first-letter {
    text-transform: uppercase;
  }
  .panel :global(.button.quiet) {
    background: var(--felt);
  }
  ul {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li + li {
    border-top: var(--thin-line) solid var(--wash);
  }
  .line {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto var(--icon-small);
    align-items: center;
    gap: var(--space-2) var(--space-3);
    min-height: var(--target-small);
    padding-block: var(--space-2);
  }
  /* What is asked about a line stands under it, and the way to ask at its end. */
  .asks {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: start;
  }
  .asks :global(.button.link) {
    min-width: var(--target-small);
  }
  /* On a phone, a longer word for Ask leaves the line's own words no room beside it, so it goes under them. */
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .asks:not(:lang(en)) {
      grid-template-columns: minmax(0, 1fr);
    }
    .asks:not(:lang(en)) :global(> .button.link) {
      justify-self: start;
    }
  }
  .line strong:last-of-type {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  [data-shared] .line {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .game {
    display: block;
  }
  summary {
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  .turns {
    display: grid;
    color: var(--sage);
  }
  details[open] .turns {
    transform: rotate(180deg);
  }
  details p {
    padding-bottom: var(--space-3);
  }
</style>
