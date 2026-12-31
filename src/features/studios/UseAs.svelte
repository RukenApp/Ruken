<!-- Instagram's list of accounts under the name: yourself, then each studio you own or can edit. The page is loaded anew as the one you pick,
     so nothing of the last one stays on it. -->
<script lang="ts">
  import { onMount, untrack } from "svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { timedFetch } from "../../lib/machines/budget.ts";
  import { send } from "../../lib/send.ts";
  import { pickStudiosWords } from "../../lib/words/studios/index.ts";
  import { pickUsingWords } from "../../lib/words/using/index.ts";
  import type { Account } from "./rules.ts";

  interface Accounts {
    accounts: Account[];
    /** They may start a studio. */ starts: boolean;
  }
  let {
    open = $bindable(false),
    near,
    visit = path => location.assign(path),
    onclose,
    sample,
  }: {
    open?: boolean;
    near?: { x: number; y: number };
    visit?: (path: string) => void;
    onclose?: () => void;
    /** For the catalogue. */ sample?: Partial<Accounts> & { problem?: string; failed?: boolean };
  } = $props();
  const words = getWords(),
    w = pickUsingWords(words.locale),
    { role } = pickStudiosWords(words.locale);
  let list = $state.raw<Accounts | undefined>(
      untrack(() => sample?.accounts && { accounts: sample.accounts, starts: sample.starts ?? true }),
    ),
    failed = $state(untrack(() => !!sample?.failed)),
    going = $state<string | null>(),
    problem = $state(untrack(() => sample?.problem ?? ""));

  async function read() {
    failed = false;
    try {
      const response = await timedFetch("/api/studios/use", { cache: "no-store" });
      if (!response.ok) throw new Error();
      list = await response.json();
    } catch {
      failed = true;
    }
  }
  onMount(() => {
    if (!sample) void read();
  });

  async function pick({ id, now }: Account) {
    if (going !== undefined) return;
    if (now) return void (open = false);
    going = id;
    problem = "";
    let said: { done?: true; problem?: string } = {};
    try {
      const response = await send("/api/studios/use", { method: "PUT", body: { studio: id } }, timedFetch);
      if (response.ok) said = await response.json();
    } catch {
      /* It says so under the list. */
    }
    // It stays busy until the page of the one they picked is there.
    if (said.done) return visit("/me");
    going = undefined;
    problem = said.problem === "gone" ? w.gone : w.failed;
    if (said.problem === "gone") void read();
  }
</script>

<Card bind:open title={w.title} {near} {onclose} busy={going !== undefined}>
  {#if failed}<FailedState title={words.list.didntLoad} line="" onretry={read} />
  {:else if !list}<Skeleton count={3} />
  {:else}
    <ul data-use-as data-state={going === undefined ? "ready" : "busy"}>
      {#each list.accounts as account (account.id)}
        <li>
          <button
            type="button"
            class="row rk-row"
            aria-pressed={account.now}
            data-pad-first={account.now ? "" : undefined}
            onclick={() => pick(account)}
          >
            <Face name={account.name} src={account.photo ?? undefined} />
            <span class="words">
              <b>{account.name}</b><small>{account.role ? role[account.role] : w.you}</small>
            </span>
            {#if going !== undefined && going === account.id}<Spinner />
            {:else if account.now}<Icon name="check" size="small" />
            {:else if account.news}<span class="news">{w.news(account.news)}</span>{/if}
          </button>
        </li>
      {/each}
      {#if list.starts}<li>
          <button type="button" class="row rk-row" onclick={() => going === undefined && visit("/studio/new")}>
            <Icon name="plus" size="small" /><b class="words">{w.start}</b>
          </button>
        </li>{/if}
    </ul>
  {/if}
  {#if problem}<FieldError text={problem} />{/if}
  <p>{w.yours}</p>
</Card>

<style>
  ul {
    display: grid;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: calc(var(--target-big) + var(--space-4));
    padding: var(--space-3) var(--space-4);
    --row-bg: var(--felt-raised);
    border-radius: var(--radius-tile);
    color: var(--chalk);
    font: var(--weight-text) var(--text-md) / var(--line-tight) var(--font-text);
    text-align: left;
    cursor: pointer;
  }
  .words {
    display: grid;
    flex: 1;
    gap: var(--space-1);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  small,
  .news {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  .news {
    flex: none;
    color: var(--pay-light);
  }
</style>
