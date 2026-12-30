<!-- Xbox Game Pass settings card, profile.html#sfriends -->
<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import SwitchList from "../../lib/ui/SwitchList.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import HintRow from "../../lib/ui/HintRow.svelte";
  import { startCommand } from "../../lib/machines/command.ts";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickPeopleWords } from "../../lib/words/people/index.ts";
  import type { FriendsProps } from "./people.browser.ts";
  import type { FriendsSee } from "./ports.ts";

  let { values, onback, onclose, onlanguage, initial = "rest" }: FriendsProps = $props();
  const w = pickPeopleWords(getWords().locale).friendsSee;
  const keys = ["playing", "played", "earned"] as const;
  const checked = $state(untrack(() => ({ ...values })));
  const states = $state({ playing: untrack(() => initial), played: "rest", earned: "rest" } as Record<
    keyof FriendsSee,
    "rest" | "saving" | "failed"
  >);
  const phase = $derived(
    keys.some(k => states[k] === "saving") ? "saving" : keys.some(k => states[k] === "failed") ? "failed" : "rest",
  );

  const commands: Partial<Record<keyof FriendsSee, ReturnType<typeof startCommand>>> = {};
  onDestroy(() => {
    for (const command of Object.values(commands)) command.leave();
  });

  function save(key: keyof FriendsSee, on: boolean) {
    const previous = commands[key];
    if (previous?.machine.state === "failed") return previous.retry();
    const command = startCommand(async id => {
      const response = await fetch("/api/people/friends-see", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "Idempotency-Key": id },
        body: JSON.stringify({ [key]: on }),
        signal: AbortSignal.timeout(WAIT_BUDGET_MS),
      });
      return response.ok && (await response.json()).on === on;
    });
    commands[key] = command;
    command.machine.subscribe(state => {
      if (state === "failed") checked[key] = !on;
      states[key] = state === "failed" ? "failed" : state === "done" ? "rest" : "saving";
    });
    command.tap();
  }
</script>

<Card open look="solid" title={w.title} {onback} {onclose} {onlanguage}>
  <div data-friends-see data-state={phase}>
    <p>{w.line}</p>
    <SwitchList>
      {#each keys as key (key)}
        <Switch
          title={w[key]}
          line={key === "earned" ? w.hint : undefined}
          bind:checked={checked[key]}
          state={states[key] === "saving" ? "saving" : "rest"}
          onchange={on => save(key, on)}
        />
      {/each}
    </SwitchList>
    {#if phase === "failed"}<FieldError text={w.failed} />{/if}
    <HintRow />
  </div>
</Card>

<style>
  [data-friends-see] {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
  }
  p {
    margin: 0;
    color: var(--sage);
    font: var(--weight-text) var(--text-md) / var(--line-tight) var(--font-text);
  }
</style>
