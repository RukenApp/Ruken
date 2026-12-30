<!-- Game Pass audience card. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickSiteWords } from "../../../lib/words/site/index.ts";
  let { id, rate }: { id: "players" | "makers"; rate?: number } = $props();
  const { landing: w, foot } = pickSiteWords(getWords().locale);
  const card = $derived(w[id]);
</script>

<section {id} class="panel" data-state="ready">
  <b>{card.label}</b>
  <h2>{card.title}</h2>
  <p>{card.intro}</p>
  <ul>
    {#each card.points as point (point)}<li>{point}</li>{/each}
  </ul>
  {#if id === "makers"}
    <div class="rate">{rate === undefined ? w.selective : w.rate(rate)}</div>
  {/if}
  <div class="links">
    {#if id === "players"}
      <a class="primary" href={resolve("/feed")}>{foot.play}</a>
      <a href="#price">{w.seePrice}</a>
    {:else}
      <a class="primary" href={resolve("/make")}>{foot.add}</a>
      <a href={resolve("/(public)/help/topic/[topic=topic]", { topic: "making" })}>{foot.makerHelp}</a>
    {/if}
  </div>
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
  }
  .links {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    flex-wrap: wrap;
    margin-top: auto;
  }
  .rate {
    background: var(--felt);
    padding: var(--space-4);
    border-radius: var(--radius-field);
    font: var(--weight-text) var(--title-sm)/var(--line-tight) var(--font-display);
  }
</style>
