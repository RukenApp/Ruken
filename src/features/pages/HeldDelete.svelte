<!-- Delete my account on the paused page, which has no Settings: Settings' own question (SettingsScreen), before anything is sent. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickSettingsWords } from "../../lib/words/settings/index.ts";
  import { LazyLastPayLines, type loadLastPayLines, type LastPay } from "../money/money.browser.ts";
  import { together } from "../../lib/words/together.ts";

  let {
    date,
    maker,
    lastPay = null,
    LastPayLines,
    asking = false,
    onlanguage,
  }: {
    /** When it would be gone. */ date: Date;
    /** Has a game that is up. */ maker: boolean;
    /** What they are still owed. */ lastPay?: LastPay | null;
    /** For the catalogue. */ LastPayLines?: Awaited<ReturnType<typeof loadLastPayLines>>;
    asking?: boolean;
    onlanguage: () => void;
  } = $props();
  const words = getWords(),
    w = pickSettingsWords(words.locale);
  const day = $derived(
    new Intl.DateTimeFormat(words.locale, { day: "numeric", month: "long", timeZone: "America/Chicago" }).format(date),
  );
  let open = $derived(asking),
    busy = $state(false);
  let lazyReady = $state(false);
  const payReady = $derived(!!LastPayLines || lazyReady);
  const blocked = $derived(!!lastPay && !payReady);
  $effect(() => {
    if (!open || !lastPay) lazyReady = false;
  });
</script>

<Button
  wide
  variant="remove"
  onclick={() => {
    open = true;
  }}
>
  {w.delete}
</Button>
<Card bind:open look="solid" title={w.question} {busy} {onlanguage}>
  {#if lastPay}
    {#if open && LastPayLines}
      <LastPayLines {lastPay} {day} />
    {:else if open}
      <LazyLastPayLines
        {lastPay}
        {day}
        onready={ready => {
          lazyReady = ready;
        }}
      />
    {/if}
  {:else}
    <p>{together(w.goes(day), w.lost)}</p>
  {/if}
  {#if maker}<p>{w.maker}</p>{/if}
  {#snippet actions()}
    <div class="pair">
      <form
        method="post"
        action="?/delete"
        onsubmit={event => {
          if (blocked || busy) event.preventDefault();
          else busy = true;
        }}
      >
        <Button
          type="submit"
          wide
          variant="danger"
          state={busy ? "busy" : blocked ? "disabled" : "rest"}
          busyWord={words.common.saving}
        >
          {w.delete}
        </Button>
      </form>
      <Button
        wide
        variant="quiet"
        onclick={() => {
          open = false;
        }}
      >
        {w.keep}
      </Button>
    </div>
  {/snippet}
</Card>

<style>
  p,
  form {
    margin: 0;
  }
  .pair {
    display: grid;
    gap: var(--space-2);
  }
  @media (min-width: 30rem) and (orientation: landscape) and (max-height: 31.25rem) {
    .pair {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
