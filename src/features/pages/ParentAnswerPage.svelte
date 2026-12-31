<!-- Game Pass standalone decision card, sheets.html #parentask and #parentdone. -->
<script lang="ts">
  import { tick } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import LanguageButton from "../../lib/ui/LanguageButton.svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import type { ParentChoice, ParentPage } from "../accounts/accounts.ts";
  import { pickParentsWords } from "../../lib/words/parents/index.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Details =
    | { kind: "ended" }
    | {
        kind: "open" | "yes" | "no" | "off";
        name: string;
        age: number | null;
        answeredAt: Date | null;
      };
  let {
    details,
    answer,
    done,
  }: {
    details: Details;
    answer: (choice: ParentChoice) => Promise<ParentPage>;
    done?: ParentPage;
  } = $props();

  const words = getWords();
  const p = pickParentsWords(words.locale);
  let language = $state(false);
  let saving = $state<ParentChoice | null>(null);
  let failed = $state(false);
  let result = $state<ParentPage>();
  let heading = $state<HTMLHeadingElement>();
  const response = $derived(result ?? done);
  const kind = $derived(response?.kind ?? details.kind);
  const view = $derived(
    kind === "ended" ? "gone" : kind === "yes" ? (response ? "yes" : "saidyes") : kind === "open" ? "ask" : "nope",
  );

  async function choose(choice: ParentChoice) {
    if (saving) return;
    saving = choice;
    failed = false;
    try {
      result = await answer(choice);
      await tick();
      giveFocus(heading);
    } catch {
      failed = true;
    } finally {
      saving = null;
    }
  }
  const busy = (choice: ParentChoice) => (saving === null ? "rest" : saving === choice ? "busy" : "disabled");
  const date = (at: Date) =>
    new Intl.DateTimeFormat(words.locale, {
      timeZone: "America/Chicago",
      month: "long",
      day: "numeric",
    }).format(at);
</script>

<div class="parent rk-solid" data-parent="" data-state={saving ? "saving" : failed ? "failed" : view}>
  <section>
    <header>
      <span><b>{words.wordmark.name}</b>{p.from}</span><LanguageButton current onclick={() => (language = true)} />
    </header>
    {#if view === "gone" || details.kind === "ended"}
      <h1 bind:this={heading} tabindex="-1">{p.gone}</h1>
      <p>{p.ended}</p>
    {:else if view === "yes" || view === "nope"}
      <h1 bind:this={heading} tabindex="-1">
        <Icon name="check" size="big" />{view === "yes" ? p.thanksYes : p.thanksNo}
      </h1>
      <p>{response?.kind === "yes" ? (response.held ? p.yesDone(details.name) : p.held) : p.noDone(details.name)}</p>
    {:else}
      <h1>{p.ask(details.name)}</h1>
      <p>{p.about(details.name, details.age)}</p>
      <dl>
        <div>
          <dt>{p.ifYes}</dt>
          <dd>{p.learn(details.name)}</dd>
        </div>
        <div>
          <dt>{p.ifNo}</dt>
          <dd>{p.same(details.name)}</dd>
        </div>
      </dl>
      {#if failed}<p role="alert">{p.failed}</p>
      {:else if view === "saidyes" && details.answeredAt}<p>{p.said(date(details.answeredAt))}</p>
      {:else}<p class="note">{p.note}</p>{/if}
      {#if view === "saidyes"}
        <Button data-pad-first="" state={busy("off")} busyWord={words.common.saving} onclick={() => choose("off")}>
          {p.change}
        </Button>
      {:else}
        <div class="actions">
          <Button data-pad-first="" state={busy("yes")} busyWord={words.common.saving} onclick={() => choose("yes")}>
            {p.yes}
          </Button>
          <Button variant="quiet" state={busy("no")} busyWord={words.common.saving} onclick={() => choose("no")}>
            {p.no}
          </Button>
        </div>
      {/if}
    {/if}
  </section>
</div>
<LanguagePicker bind:open={language} />

<style>
  .parent {
    border-top: var(--window-top) solid transparent;
    height: 100dvh;
    display: grid;
    place-items: start center;
    overflow: auto;
    scroll-padding-block: var(--space-2);
    padding-block: 0 var(--space-3);
    background: var(--felt);
  }
  section {
    display: grid;
    gap: var(--space-4);
    width: min(100%, var(--card-width-upright));
    padding: var(--space-6);
    overflow-wrap: anywhere;
  }
  @media (min-width: 37.5625rem) and (orientation: portrait) {
    .parent {
      padding-top: calc(2 * var(--space-3));
    }
  }
  @media (min-width: 30rem) and (orientation: landscape) {
    .parent {
      padding-top: calc(4 * var(--space-3));
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .parent {
      padding-top: var(--space-3);
    }
  }
  header,
  h1 {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  header {
    justify-content: space-between;
  }
  header,
  dd,
  .note {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  h1,
  dl,
  dd,
  p {
    margin: 0;
  }
  h1 {
    font: var(--weight-text) var(--title-md) / var(--line-tight) var(--font-display);
  }
  p,
  dl {
    font-size: var(--text-md);
    line-height: var(--line-text);
  }
  dl div {
    border-top: var(--line) solid var(--wash);
    padding-top: var(--space-2);
  }
  h1 :global(.icon) {
    background: var(--felt-raised);
    color: var(--pay-light);
    border-radius: var(--radius-round);
    padding: var(--space-2);
  }
  dt {
    font-weight: var(--weight-strong);
  }
  dl,
  .actions {
    display: grid;
    gap: var(--space-3);
  }
  .actions {
    grid-template-columns: 1fr 1fr;
  }
  [role="alert"] {
    color: var(--wrong);
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    section {
      padding: var(--space-4);
      gap: var(--space-2);
    }
    h1 {
      font-size: var(--title-sm);
    }
    p,
    dl {
      font-size: var(--text-sm);
    }
  }
  @media (max-width: 25rem) {
    .actions {
      grid-template-columns: 1fr;
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    section {
      width: min(100%, var(--card-width-sideways));
      padding: var(--space-2) var(--space-5);
    }
    dl {
      grid-template-columns: 1fr 1fr;
    }
  }
</style>
