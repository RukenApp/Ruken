<!-- The one page a suspended person sees: until when, why, and the way to Help, out, or to delete the account. Reference: Xbox Game Pass's
     standalone decision card, as ParentAnswerPage draws it. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import LanguageButton from "../../lib/ui/LanguageButton.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickSiteWords } from "../../lib/words/site/index.ts";
  import type { SaidReason } from "../accounts/accounts.browser.ts";
  import { loadLookAgain, type AppealState } from "../actions/actions.browser.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import type { LastPay, loadLastPayLines } from "../money/money.browser.ts";
  import HeldDelete from "./HeldDelete.svelte";

  let {
    leaving,
    LastPayLines,
    until,
    reason,
    look = null,
    onhelp,
  }: {
    /** What "Delete my account" says first. */ leaving: {
      date: Date;
      maker: boolean;
      lastPay?: LastPay | null;
      asking?: boolean;
    };
    LastPayLines?: Awaited<ReturnType<typeof loadLastPayLines>>;
    /** Null when the account is closed for good. */ until: Date | null;
    reason: SaidReason;
    /** Null when there is nothing to ask. */ look?: AppealState | null;
    onhelp: () => void;
  } = $props();
  const words = getWords(),
    w = pickSiteWords(words.locale).held;
  let language = $state(false),
    phase = $state<"ready" | "asking" | "asked" | "failed">("ready");
  const day = $derived(
    until && new Intl.DateTimeFormat(words.locale, { timeZone: "America/Chicago", dateStyle: "long" }).format(until),
  );
</script>

<svelte:head><title>{day ? w.title : w.closed}</title></svelte:head>

<div class="held rk-solid" data-held data-state={phase}>
  <section>
    <header><b>{words.wordmark.name}</b><LanguageButton current onclick={() => (language = true)} /></header>
    <h1>{day ? w.title : w.closed}</h1>
    <p class="until">{day ? w.until(day) : w.forGood}</p>
    <dl>
      <dt>{w.why}</dt>
      <dd>{w.reasons[reason]}</dd>
    </dl>
    {#if day}<p>{w.stays}</p>{/if}
    {#if look}{#await loadLookAgain() then LookAgain}<LookAgain
          kind="hold"
          known={look}
          asked={w.asked}
          kept={w.kept}
          bind:phase
        />{/await}{/if}
    <div class="actions">
      <Button wide data-pad-first="" onclick={onhelp}>{w.help}</Button>
      <form method="post" action="/sign-out"><Button type="submit" wide variant="quiet">{w.signOut}</Button></form>
      <HeldDelete {...leaving} {LastPayLines} onlanguage={() => (language = true)} />
    </div>
  </section>
</div>
<LanguagePicker bind:open={language} />

<style>
  .held {
    border-top: var(--window-top) solid transparent;
    min-height: 100dvh;
    display: grid;
    place-items: start center;
    background: var(--felt);
    overflow-wrap: anywhere;
  }
  section {
    display: grid;
    gap: var(--space-4);
    width: min(100%, var(--card-width-upright));
    padding: var(--space-6);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    color: var(--sage);
  }
  h1,
  p,
  dl,
  dd,
  form {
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
  .until {
    font-size: var(--text-lg);
  }
  dl {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-4);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
  }
  dt {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  dd {
    font-weight: var(--weight-strong);
  }
  .actions {
    display: grid;
    gap: var(--space-3);
  }
  @media (min-width: 30rem) and (orientation: landscape), (min-width: 37.5625rem) {
    .held {
      padding-top: calc(2 * var(--space-3));
    }
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    section {
      padding: var(--space-4);
      gap: var(--space-3);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .held {
      padding-top: 0;
    }
    section {
      width: min(100%, var(--card-width-sideways));
      padding: var(--space-2) var(--space-5);
    }
    .actions {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  /* A short phone on its side still shows every button. */
  @media (max-height: 21.25rem) and (min-width: 30rem) and (orientation: landscape) {
    section {
      gap: var(--space-2);
    }
    dl {
      padding: var(--space-2) var(--space-4);
    }
  }
</style>
