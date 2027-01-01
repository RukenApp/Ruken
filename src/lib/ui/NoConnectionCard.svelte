<!-- The solid card every page shows when the connection is off (components.md section 6; getting-in.md): a quiet mark,
     No connection, one line, and Try again. Trying shows while it checks; a try that finds nothing says Still no
     connection. Solid, never glass (owner, 2026-12-05 07:16 UTC). -->
<script lang="ts">
  import Button from "./Button.svelte";
  import Icon from "./Icon.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let { now = "off", onretry }: { now?: "off" | "trying" | "still"; onretry?: () => void } = $props();
</script>

<section class="card rk-solid" role="alert" data-state={now}>
  <span class="mark"><Icon name="nowifi" size="big" /></span>
  <h2>{words.noConnection.title}</h2>
  <p>{words.noConnection.line}</p>
  {#if now === "still"}<p class="bad">{words.noConnection.still}</p>{/if}
  <Button
    wide
    state={now === "trying" ? "busy" : "rest"}
    busyWord={words.noConnection.trying}
    onclick={onretry}
    data-pad-first=""
  >
    {words.common.tryAgain}
  </Button>
</section>

<style>
  .card {
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    width: min(100%, var(--card-width-upright));
    padding: var(--space-6) var(--space-5);
    border-radius: var(--radius-card);
    background: var(--felt-raised);
    color: var(--chalk);
    text-align: center;
  }
  .mark {
    display: grid;
    place-items: center;
    width: var(--done-mark);
    height: var(--done-mark);
    border-radius: var(--radius-round);
    background: var(--felt);
    color: var(--pay-light);
  }
  h2 {
    margin: 0;
    font: var(--weight-text) var(--title-md) / var(--line-tight) var(--pg-font);
  }
  p {
    margin: 0;
    color: var(--sage);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
  }
  .bad {
    color: var(--wrong);
    font-weight: var(--weight-strong);
  }
  /* A sideways phone has little height: the card closes up so all of it fits, Still no connection included. */
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .card {
      gap: var(--space-2);
      padding: var(--space-4) var(--space-5);
    }
  }
</style>
