<!-- Instagram Reels recommendations, using the account's parent permission. -->
<script lang="ts">
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import { tick, untrack } from "svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import SwitchList from "../../lib/ui/SwitchList.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickSettingsWords } from "../../lib/words/settings/index.ts";
  import { deleteChip, fresh, learning, undo } from "../actions/actions.browser.ts";
  import type { Settings } from "../accounts/accounts.browser.ts";
  import PrivateLine from "./PrivateLine.svelte";
  import { saves, visit, words } from "./controls.svelte.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  let language = $state(false);

  let {
    chips,
    personal,
    parent,
    shown,
    onback,
    onclose = () => visit("/me"),
  }: {
    shown?: "saving" | "failed" | "starting-fresh" | "fresh" | "undoing";
    chips: { name: string; id: string; direction: "more" | "less" }[];
    personal: boolean;
    parent: Settings["parent"] | null;
    /** Where it goes back to, when it was opened from Settings. */
    onback?: () => void;
    onclose?: () => void;
  } = $props();
  const w = words(),
    ui = getWords(),
    settings = pickSettingsWords(ui.locale),
    save = saves();
  const locked = $derived(parent !== null && parent !== "yes");
  let enabled = $state(untrack(() => personal));
  let receipt = $state<string | null>(null);
  let removed = $state<string[]>([]);
  const visible = $derived(chips.filter(chip => !removed.includes(chip.id)));
  const phase = $derived(
    shown ?? (locked ? "waiting-for-parent" : save.state === "ready" && receipt ? "fresh" : save.state),
  );
  const busy = $derived(phase === "saving" || phase === "starting-fresh" || phase === "undoing");
  const started = $derived(!!receipt || phase === "fresh" || phase === "undoing");
  let section: HTMLElement;
  let pair = $state<HTMLDivElement>();
  let confirmed = $state(untrack(() => personal));

  let switchSave = $state(untrack(() => shown === "failed" || shown === "saving"));
  let failure = $state<HTMLDivElement>();
  $effect(() => {
    if (phase === "failed") failure?.querySelector("button")?.focus();
  });
  function tabFromRetry(event: KeyboardEvent) {
    if (event.key !== "Tab" || event.shiftKey || event.ctrlKey || event.metaKey) return;
    const first = section.closest("dialog")?.querySelector<HTMLButtonElement>("button:enabled");
    if (!first) return;
    event.preventDefault();
    first.focus();
  }

  function learn(on: boolean) {
    switchSave = true;
    save.run(
      id => learning(id, on),
      () => (confirmed = enabled = on),
    );
  }
  $effect(() => {
    if (!switchSave || busy) return;
    if (phase === "failed") {
      enabled = confirmed;
      return;
    }
    switchSave = false;
    void tick().then(() => giveFocus(section?.querySelector<HTMLElement>('[role="switch"]')));
  });

  function remove(id: string, button: EventTarget | null) {
    if (busy) return;
    switchSave = false;
    const buttons = () => Array.from(section.querySelectorAll<HTMLButtonElement>(".chips button"));
    const index = buttons().findIndex(node => node === button);
    save.run(
      key => deleteChip(id, key),
      async () => {
        removed.push(id);
        await tick();
        const left = buttons();
        const heading = section?.closest("dialog")?.querySelector("h2");
        if (heading) heading.tabIndex = -1;
        giveFocus(left[index] ?? left.at(-1) ?? heading);
      },
    );
  }

  async function finish(id: string) {
    receipt = id;
    await tick();
    giveFocus(pair?.querySelector("button"));
  }
</script>

<Card
  open
  onlanguage={() => (language = true)}
  look={started ? "done" : "solid"}
  title={started ? w.started : settings.feed}
  {onback}
  {onclose}
>
  <section bind:this={section} data-you="feed" data-state={phase}>
    <PrivateLine />
    {#if started}
      <p>{w.again}</p>
    {:else if locked && parent}
      <p>{w.parent}</p>
      <div class="locked" aria-live="polite">
        <SwitchList>
          <Switch state="locked" title={settings.learn} checked={false} line={settings.parent[parent]} />
        </SwitchList>
      </div>
      <Button onclick={() => visit("/settings/feed")}>
        {parent === "waiting" ? settings.cancel : parent === "no" ? settings.again : ui.gettingIn.title.parent}
      </Button>
    {:else}
      <p>{w.about}</p>
      <div inert={busy && !switchSave}>
        <SwitchList>
          <Switch
            title={settings.learn}
            bind:checked={enabled}
            state={phase === "failed" && switchSave ? "failed" : busy && switchSave ? "saving" : "rest"}
            line={parent === "yes" ? settings.parent.yes : enabled ? w.on : w.off}
            onchange={learn}
          />
        </SwitchList>
      </div>
      {#if visible.length}
        <div class="groups">
          {#each ["more", "less"] as direction (direction)}
            <div>
              <h3>{direction === "more" ? w.more : w.less}</h3>
              <div class="chips">
                {#each visible.filter(chip => chip.direction === direction) as chip (chip.id)}
                  <Button
                    variant="quiet"
                    aria-disabled={busy}
                    aria-label={w.removeChip(chip.name)}
                    onclick={event => remove(chip.id, event.currentTarget)}
                  >
                    {chip.name}<Icon name="close" size="small" />
                  </Button>
                {:else}<p>{w.nothing}</p>{/each}
              </div>
            </div>
          {/each}
        </div>
      {:else}<EmptyState icon="taste" title={w.nothing} line={w.watch} />{/if}
    {/if}
  </section>
  {#snippet actions()}
    {#if phase === "failed"}
      <div class="failure" role="alert" bind:this={failure}>
        {receipt ? w.undoFailed : w.failed}
        <Button onclick={save.retry} onkeydown={tabFromRetry}>{ui.common.tryAgain}</Button>
      </div>
    {:else if started}
      <div class="pair" bind:this={pair}>
        <Button state={busy ? "disabled" : "rest"} onclick={onback ?? onclose}>{ui.common.done}</Button>
        <Button
          variant="quiet"
          state={busy ? "busy" : "rest"}
          onclick={() =>
            save.run(
              () => undo(receipt!),
              () => location.reload(),
              "undoing",
            )}
        >
          {ui.common.undo}
        </Button>
      </div>
    {:else if !locked && visible.length}
      <Button
        wide
        variant="quiet"
        state={phase === "starting-fresh" ? "busy" : busy ? "disabled" : "rest"}
        busyWord={w.starting}
        onclick={() => {
          switchSave = false;
          save.run(fresh, finish, "starting-fresh");
        }}
      >
        {w.fresh}
      </Button>
    {/if}
  {/snippet}
</Card>
<LanguagePicker solid bind:open={language} />

<style>
  section {
    display: grid;
    gap: var(--space-3);
  }
  p,
  h3 {
    margin: 0;
  }
  .locked :global(.track) {
    opacity: 0.5;
  }
  .groups {
    display: grid;
    gap: var(--space-3);
  }
  @media (min-width: 37.5625rem) {
    .groups {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  h3 {
    margin-bottom: var(--space-2);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .chips :global(button) {
    max-width: 100%;
    overflow-wrap: anywhere;
    font-size: var(--text-md);
    padding: var(--space-2) var(--space-3);
  }
  .failure {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    font-size: var(--text-sm);
    color: var(--wrong);
  }
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }
</style>
