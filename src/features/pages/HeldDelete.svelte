<!-- Delete my account on the paused page, which has no Settings: Settings' own question (SettingsScreen), before anything is sent. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import { getWords } from "../../lib/ui/words.ts";

  let { date, maker, asking = false, onlanguage }: {
    /** When it would be gone. */ date: Date; /** Has a game that is up. */ maker: boolean; /** For the catalogue. */ asking?: boolean; onlanguage: () => void;
  } = $props();
  const words = getWords(), w = words.settings;
  const day = $derived(new Intl.DateTimeFormat(words.locale, { day: "numeric", month: "long", timeZone: "America/Chicago" }).format(date));
  let open = $derived(asking), busy = $state(false);
  const close = () => { open = false; };
</script>

<Button wide variant="remove" onclick={() => { open = true; }}>{w.delete}</Button>
{#if open}
  <Card open look="solid" title={w.question} {busy} {onlanguage} onclose={close}>
    <p>{w.goes(day)} {w.lost}</p>
    {#if maker}<p>{w.maker}</p>{/if}
    {#snippet actions()}
      <div class="pair">
        <form method="post" action="?/delete" onsubmit={() => { busy = true; }}>
          <Button type="submit" wide variant="danger" state={busy ? "busy" : "rest"} busyWord={words.common.saving}>{w.delete}</Button>
        </form>
        <Button wide variant="quiet" onclick={close}>{w.keep}</Button>
      </div>
    {/snippet}
  </Card>
{/if}

<style>
  p, form { margin: 0; }
  .pair { display: grid; gap: var(--space-2); }
  @media (orientation: landscape) and (max-height: 31.25rem) { .pair { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
