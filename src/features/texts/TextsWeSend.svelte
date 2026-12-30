<!-- Xbox Game Pass settings card, profile.html#snote -->
<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import Card from "../../lib/ui/Card.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import HintRow from "../../lib/ui/HintRow.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import SwitchList from "../../lib/ui/SwitchList.svelte";
  import { startCommand } from "../../lib/machines/command.ts";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickTextWords } from "../../lib/words/texts/index.ts";
  import { TEXT_KINDS, type TextKind } from "./kinds.ts";
  import type { TextsProps } from "./texts.browser.ts";

  let { choices, onback, onclose, onlanguage, initial = "rest" }: TextsProps = $props();
  const w = pickTextWords(getWords().locale);
  const checked = $state(untrack(() => ({ ...choices.on })));
  const states = $state({ playtest: untrack(() => initial), answer: "rest", extra: "rest", wishlist: "rest" } as Record<
    TextKind,
    "rest" | "saving" | "failed"
  >);
  const phase = $derived(
    TEXT_KINDS.some(kind => states[kind] === "saving")
      ? "saving"
      : TEXT_KINDS.some(kind => states[kind] === "failed")
        ? "failed"
        : "rest",
  );

  const commands: Partial<Record<TextKind, ReturnType<typeof startCommand>>> = {};
  onDestroy(() => {
    for (const command of Object.values(commands)) command.leave();
  });

  function save(kind: TextKind, on: boolean) {
    const previous = commands[kind];
    if (previous?.machine.state === "failed") return previous.retry();
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const command = startCommand(async id => {
      const response = await fetch("/api/texts", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "Idempotency-Key": id },
        body: JSON.stringify({ kind, on, zone }),
        signal: AbortSignal.timeout(WAIT_BUDGET_MS),
      });
      return response.ok && (await response.json()).on === on;
    });
    commands[kind] = command;
    command.machine.subscribe(state => {
      if (state === "failed") checked[kind] = !on;
      states[kind] = state === "failed" ? "failed" : state === "done" ? "rest" : "saving";
    });
    command.tap();
  }
</script>

<Card open look="solid" title={w.title} {onback} {onclose} {onlanguage}>
  <div data-texts data-state={phase}>
    <p>{w.line}</p>
    {#if choices.stopped}<div class="stopped" role="status">
        <b>{w.stopped.title}</b><span>{w.stopped.line}</span>{#if choices.stopped === "account"}<span>
            {w.stopped.account}
          </span>{/if}
      </div>{/if}
    <SwitchList pairs>
      {#each TEXT_KINDS as kind (kind)}
        <Switch
          title={w.kinds[kind].title}
          line={w.kinds[kind].line || undefined}
          bind:checked={checked[kind]}
          state={states[kind] === "saving" ? "saving" : "rest"}
          onchange={on => save(kind, on)}
        />
      {/each}
    </SwitchList>
    {#if phase === "failed"}<FieldError text={w.failed} />{/if}
    <p>{w.fine}</p>
    <HintRow />
  </div>
</Card>

<style>
  [data-texts] {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
  }
  p {
    margin: 0;
    color: var(--sage);
    font: var(--weight-text) var(--text-md) / var(--line-tight) var(--font-text);
  }
  .stopped {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-3);
    border-radius: var(--radius-box);
    background: var(--felt-raised);
    font: var(--weight-text) var(--text-md) / var(--line-tight) var(--font-text);
  }
  .stopped b {
    font-weight: var(--weight-strong);
  }
  .stopped span {
    color: var(--sage);
  }
</style>
