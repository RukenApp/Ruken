<!-- Look up (staff.html #find): one box, and under it who you looked up lately or what it found. Reference: Xbox Game
     Pass search. What was typed stays in the box and in the press's body, never in an address. -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import SearchField from "../../lib/ui/SearchField.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import { accountAddress, PHONE_SIGNS, type FindView, type Found, type PersonFound } from "./rooms/find.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { waited } from "./views.ts";

  type Phase = "ready" | "loading" | "failed" | "nogo";
  type Sample = { typed: string; found?: Found; phase?: Phase };
  let { view, sample, onback }: { view: FindView; /** For the catalogue. */ sample?: Sample; onback?: () => void } =
    $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    w = words.find;
  const first = untrack(() => sample);
  let typed = $state(first?.typed ?? ""),
    asked = $state(first?.typed ?? "");
  let found = $state.raw(first?.found),
    phase = $state<Phase>(first?.phase ?? "ready");
  let turn = 0;
  let form: HTMLFormElement;
  const nothing = $derived(!!found && !found.people.length && !found.games.length);

  async function search() {
    const q = typed.trim(),
      mine = ++turn;
    if (!q) return clear();
    asked = q;
    found = undefined;
    phase = "loading";
    try {
      const response = await send("/api/staff/find", { method: "POST", body: { q } }, ((url, init) =>
        fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
      const answer = response.ok ? ((await response.json()) as Found) : undefined;
      // A later search, or an emptied box, has taken over.
      if (mine !== turn) return;
      found = answer;
      phase = answer ? "ready" : response.status === 429 ? "nogo" : "failed";
    } catch {
      if (mine === turn) phase = "failed";
    }
  }

  /** Try again goes with the card it is on, so the focus moves to Search first. */
  function retry() {
    form.querySelector<HTMLElement>("[type=submit]")?.focus();
    void search();
  }

  function clear() {
    turn++;
    found = undefined;
    phase = "ready";
  }

  /** What to look for again after Back. Nothing with as many digits as a phone number is ever kept. */
  export const kept = () => (found?.by === "words" && (asked.match(/\p{Nd}/gu)?.length ?? 0) < 7 ? asked : "");
  export function again(q: string) {
    typed = q;
    void search();
  }

  /** What was typed is a phone number or a part of one, so a spelling is not what is wrong. */
  const digits = $derived(/\d/.test(asked) && PHONE_SIGNS.test(asked));
  const about = ({ state, handle, reported }: PersonFound) =>
    [w.states[state], handle && words.shell.address(handle), reported && w.reported].filter(Boolean).join(" · ");
</script>

<StaffPage
  {onback}
  title={words.rooms.find}
  room="find"
  back="/staff/desk"
  phase={phase === "ready" && nothing ? "empty" : phase}
>
  <form
    bind:this={form}
    role="search"
    onsubmit={event => {
      event.preventDefault();
      void search();
    }}
  >
    <span class="label" aria-hidden="true">{w.label}</span>
    <SearchField
      label={w.label}
      maxlength={80}
      bind:value={typed}
      oninput={value => {
        if (!value) clear();
      }}
    />
    <Button type="submit" state={phase === "loading" ? "busy" : "rest"} busyWord={words.shell.loading}>
      {w.search}
    </Button>
  </form>
  <p class="hint">{w.hint}</p>
  <div class="answer" aria-live="polite">
    {#if phase === "failed" || phase === "nogo"}
      <FailedState
        title={phase === "nogo" ? w.wait : words.shell.loadFailed}
        line={phase === "nogo" ? words.shell.limited : words.shell.connection}
        onretry={retry}
      />
    {:else if nothing}
      <EmptyState
        icon="search"
        title={found?.by === "phone" ? w.noPhone : w.empty(asked)}
        line={digits ? w.partPhone : w.emptyLine}
      />
    {:else if found}
      {#if found.people.length}
        <Tile title={w.people}>
          <div>
            {#each found.people as person (person.id)}
              <Row icon="you" title={person.name} line={about(person)} href={accountAddress(person.id)} />
            {/each}
          </div>
          {#if found.by === "phone"}<p class="hint">{w.byPhone}</p>{/if}
        </Tile>
      {/if}
      {#if found.games.length}
        <Tile title={w.games}>
          <div>
            {#each found.games as game (game.id)}<Row
                icon="games"
                title={game.name}
                line={words.by(game.maker)}
                href={accountAddress(game.makerId)}
              />{/each}
          </div>
        </Tile>
      {/if}
    {:else if phase === "ready" && view.lately.length}
      <Tile title={w.lately}>
        <div>
          {#each view.lately as { id, name, at } (id)}<Row
              icon="you"
              title={name}
              line={waited(at, view.now, locale)}
              href={accountAddress(id)}
            />{/each}
        </div>
      </Tile>
    {/if}
  </div>
</StaffPage>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-3);
  }
  .label {
    grid-column: 1 / -1;
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  .answer {
    display: grid;
    gap: var(--space-4);
  }
  @media (max-width: 37.5rem) {
    form {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
