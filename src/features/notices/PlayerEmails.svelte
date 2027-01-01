<!-- Xbox Game Pass settings card, as TextsWeSend (profile.html#snote) -->
<script lang="ts">
  import { untrack } from "svelte";
  import Card from "../../lib/ui/Card.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import HintRow from "../../lib/ui/HintRow.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import SwitchList from "../../lib/ui/SwitchList.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickPlayerNewsWords } from "../../lib/words/playernews/index.ts";
  import { savePlayerPick, type PlayerEmailsProps } from "./notices.browser.ts";
  import { PLAYER_KINDS, type PlayerKind } from "./player-kinds.ts";

  let { choices, onback, onclose, onlanguage, initial = "rest" }: PlayerEmailsProps = $props();
  const w = pickPlayerNewsWords(getWords().locale);
  const on = $state(untrack(() => ({ ...choices.on })));
  const kinds = $derived(PLAYER_KINDS.filter(kind => choices.on[kind] !== undefined));
  const states = $state({ playtest: untrack(() => initial), wishlist: "rest", follow: "rest" } as Record<
    PlayerKind,
    "rest" | "saving" | "failed"
  >);
  const phase = $derived(
    (["saving", "failed"] as const).find(state => kinds.some(kind => states[kind] === state)) ?? "rest",
  );

  // The switch keeps the focus while it saves, and more presses of it wait for the answer.
  async function change(kind: PlayerKind, to: boolean) {
    if (states[kind] === "saving") return;
    const before = on[kind];
    on[kind] = to;
    states[kind] = "saving";
    try {
      on[kind] = await savePlayerPick(kind, to);
      states[kind] = "rest";
    } catch {
      on[kind] = before;
      states[kind] = "failed";
    }
  }
</script>

<Card open look="solid" title={w.title} {onback} {onclose} {onlanguage}>
  <div data-player-emails data-state={phase}>
    <p>{w.line(choices.email)}</p>
    <SwitchList pairs>
      {#each kinds as kind (kind)}
        <div class="one" data-state={states[kind]} aria-busy={states[kind] === "saving"}>
          <Switch
            title={w.kinds[kind].title}
            line={w.kinds[kind].line}
            bind:checked={() => on[kind] ?? false, to => change(kind, to)}
          />
          {#if states[kind] === "saving"}<div class="busy"><Spinner /></div>{/if}
        </div>
      {/each}
    </SwitchList>
    {#if phase === "failed"}<FieldError text={w.failed} />{/if}
    <HintRow />
  </div>
</Card>

<style>
  [data-player-emails] {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
  }
  p {
    margin: 0;
    color: var(--sage);
    font: var(--weight-text) var(--text-md) / var(--line-tight) var(--font-text);
    overflow-wrap: anywhere;
  }
  .one {
    position: relative;
  }
  .busy {
    display: flex;
    position: absolute;
    inset-inline-end: calc(var(--space-4) + var(--target) + var(--space-2));
    top: 50%;
    transform: translateY(-50%);
    pointer-events: none;
  }
  .one[data-state="saving"] :global(.track) {
    margin-left: calc(var(--icon-small) + var(--space-2));
  }
</style>
