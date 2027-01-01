<script module lang="ts">
  type Reason = keyof import("../../lib/words/shape.ts").WordsShape["moderation"]["reasons"];
  type Saved = { reason: Reason; note: string | null };
  type Phase =
    "loading" | "rest" | "sending" | "failed" | "thanks" | "own" | "limited" | "signedOut" | "unavailable" | "kept";
  export interface ReportPreview {
    phase: Phase;
    saved?: Saved;
  }
</script>

<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { resolve } from "$app/paths";
  import { waitOrLeave } from "../../lib/machines/budget.ts";
  import { pickGamePageWords } from "../../lib/words/gamepage/index.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ReportCard from "../../lib/ui/ReportCard.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import type { GamePage } from "./page.ts";

  let {
    game,
    preview,
    onclose,
    onlanguage,
    onsignin,
  }: {
    game: GamePage;
    preview?: ReportPreview;
    onclose: () => void;
    onlanguage: () => void;
    onsignin: () => void;
  } = $props();
  const words = getWords(),
    r = pickGamePageWords(words.locale).gameReport;
  const labels = words.moderation.reasons;
  const codes = Object.keys(labels) as Reason[];
  const reasons = codes.filter(code => code !== "other").map(code => labels[code]);
  // svelte-ignore state_referenced_locally
  let phase = $state<Phase>(preview?.phase ?? (game.signedIn ? "loading" : "signedOut"));
  // svelte-ignore state_referenced_locally
  let saved = $state(preview?.saved);
  let picked = $derived(saved ? labels[saved.reason] : "");
  let other = $derived(saved?.note ?? "");
  const edit = $derived(
    saved ? { change: r.change, withdraw: r.withdraw, onwithdraw: () => request("DELETE") } : undefined,
  );
  let open = $state(true);
  const controller = new AbortController();
  onDestroy(() => controller.abort());
  onMount(() => {
    if (phase === "loading") void request("GET");
  });

  // Tabbing through the note can leave the whole radio group above the scroll window.
  function enterReasons(event: KeyboardEvent) {
    if (event.key !== "ArrowDown" || !(event.target instanceof Element) || !event.target.closest(".top")) return;
    const choice = event.target.closest("dialog")?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]');
    if (!choice) return;
    event.preventDefault();
    choice.focus();
    choice.scrollIntoView({ block: "nearest" });
  }

  async function request(method: "GET" | "POST" | "DELETE") {
    phase = method === "GET" ? "loading" : "sending";
    try {
      const response = await fetch("/api/games/" + game.slug + "/report", {
        method,
        signal: waitOrLeave(controller.signal),
        ...(method === "POST" && {
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ reason: codes.find(code => labels[code] === picked), note: other }),
        }),
      });
      if (response.status === 401) phase = "signedOut";
      else if (response.status === 403) phase = "own";
      else if (response.status === 429) phase = "limited";
      else if (!response.ok) throw new Error();
      else if (method === "GET") {
        saved = await response.json();
        phase = "rest";
      } else if (method === "POST") phase = "thanks";
      else onclose();
    } catch {
      if (!controller.signal.aborted)
        phase = method === "GET" ? "unavailable" : method === "DELETE" ? "kept" : "failed";
    }
  }
</script>

<div data-game-report data-state={phase} role="presentation" onkeydown={enterReasons}>
  {#if phase === "rest" || phase === "sending" || phase === "failed" || phase === "thanks"}
    <ReportCard
      bind:open
      solid
      title={saved ? r.saved : r.title}
      {reasons}
      bind:picked
      bind:other
      now={phase}
      details={{ ...r, pick: words.moderation.pick }}
      {onclose}
      {onlanguage}
      onsend={() => request("POST")}
      {edit}
      about={"/g/" + game.slug}
    >
      {#snippet what()}<b>{game.name}</b>{/snippet}
    </ReportCard>
  {:else}
    <Card bind:open title={r.title} look="solid" {onclose} {onlanguage}>
      {#if phase === "loading"}<Spinner />{:else}
        <p role="status">{phase === "unavailable" ? r.failed : r[phase]}</p>
        {#if phase === "signedOut"}<Button onclick={onsignin}>{words.common.signIn}</Button>
          <a class="write" href={resolve("/(public)/contact")}>{words.report.write}</a>
        {:else if phase === "unavailable" || phase === "kept"}
          <Button onclick={() => request(phase === "kept" ? "DELETE" : "GET")}>{words.common.tryAgain}</Button>
        {/if}
      {/if}
    </Card>
  {/if}
</div>

<style>
  .write {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: var(--target);
  }
  :global([data-themed="true"]) [data-game-report] {
    --felt: var(--pg-bg);
    --felt-raised: var(--pg-card);
    --felt-deep: var(--pg-text);
    --chalk: var(--pg-text);
    --sage: var(--pg-text);
    --pay-light: var(--pg-card);
    --pay: var(--pg-text);
    --wrong: var(--pg-text);
  }
  :global([data-themed="true"]) [data-game-report] :global(.button.main:not(.rk-glass-pay)) {
    color: var(--pg-card);
    opacity: 1;
  }
  :global([data-themed="true"]) [data-game-report] :global(.done) {
    background: var(--pg-text);
  }
</style>
