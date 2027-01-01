<!-- Xbox Game Pass notification preferences, using the shared switch rows. -->
<script lang="ts">
  import { untrack } from "svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import { pickInboxWords } from "../../lib/words/inbox/index.ts";
  import { saveAlert } from "./alerts.browser.ts";

  type AlertKind = keyof typeof hints;
  type States = Partial<Record<AlertKind, "saving" | "failed">>;
  let {
    alerts,
    initial = {},
    onback,
    onsaved,
  }: {
    alerts: Record<AlertKind, boolean>;
    initial?: States;
    onback?: () => void;
    onsaved?: () => void;
  } = $props();

  const { locale, common } = getWords();
  const w = pickInboxWords(locale).pings;
  const hints = {
    answers: w.answersHint,
    playtests: w.playtestsHint,
    wishlist: undefined,
    updates: w.updatesHint,
    likes: undefined,
  };
  /** Nobody can answer them while there are no reviews, talks and questions. */
  const answers = !(["reviews", "talks", "help"] as const).every(hides);
  const liked = !(["reviews", "talks"] as const).every(hides);
  const kinds = (Object.keys(hints) as AlertKind[]).filter(kind =>
    kind === "answers" ? answers : kind === "playtests" || kind === "wishlist" ? !hides("early") : true,
  );
  let choices = $state(untrack(() => ({ ...alerts })));
  let states = $state(untrack(() => ({ ...initial })));

  // Keep the button focusable while saving. Ignore repeat activations of just this row.
  async function change(kind: AlertKind, on: boolean) {
    if (states[kind] === "saving") return;
    const previous = choices[kind];
    choices[kind] = on;
    states[kind] = "saving";
    try {
      choices[kind] = await saveAlert(kind, on, crypto.randomUUID());
    } catch {
      choices[kind] = previous;
      states[kind] = "failed";
      return;
    }
    delete states[kind];
    onsaved?.();
  }
</script>

<section data-state="ready">
  <div class="heading">
    <IconButton icon="back" label={common.back} data-pad-back="" onclick={onback} />
    <h1>{w.title}</h1>
  </div>
  <div class="choices">
    <p>{w.hint}</p>
    <div class="card rk-solid">
      {#each kinds as kind (kind)}
        <div class="row" data-alert={kind} data-state={states[kind] ?? "ready"} aria-busy={states[kind] === "saving"}>
          <Switch
            title={kind === "likes" && !liked ? w.followers : w[kind]}
            line={hints[kind]}
            bind:checked={() => choices[kind], on => change(kind, on)}
          />
          {#if states[kind] === "saving"}<div class="busy"><Spinner /></div>{/if}
          <div class="error" role="status">{states[kind] === "failed" ? w.failed : ""}</div>
        </div>
      {/each}
    </div>
  </div>
</section>

<style>
  section {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    max-height: calc(100dvh - var(--menu-clear));
    max-width: var(--talk-width);
    margin: auto;
    padding-top: var(--space-2);
  }
  .heading {
    border-top: var(--window-top) solid transparent;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding-block: var(--space-2);
  }
  h1 {
    font: var(--weight-text) var(--title-lg) / var(--line-tight) var(--font-display);
    margin: 0;
  }
  .choices {
    overflow: auto;
    padding-block: var(--space-2) var(--space-6);
    scroll-padding-block: var(--space-3);
  }
  p {
    margin: 0 0 var(--space-4);
    color: var(--sage);
    font: var(--weight-text) var(--text-lg) / var(--line-text) var(--font-text);
  }
  .card {
    background: var(--felt-raised);
    border-radius: var(--radius-card);
    padding: var(--space-3) var(--space-5);
  }
  .row {
    position: relative;
  }
  .row + .row {
    border-top: var(--thin-line) solid var(--quiet-line);
  }
  .row :global(button) {
    padding-block: var(--space-4);
    border-radius: var(--radius-small);
  }
  .busy {
    position: absolute;
    inset-inline-end: calc(var(--target) + var(--space-2));
    top: 50%;
    transform: translateY(-50%);
    pointer-events: none;
  }
  .row[data-state="saving"] :global(.track) {
    margin-left: calc(var(--icon-small) + var(--space-2));
  }
  .error {
    color: var(--wrong);
  }
  .error:not(:empty) {
    padding-bottom: var(--space-3);
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .heading {
      padding-left: calc(4 * var(--target) + 5 * var(--space-1) + var(--space-3));
    }
  }
</style>
