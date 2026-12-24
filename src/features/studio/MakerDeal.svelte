<!-- Xbox Game Pass, studio.html#agree. The legal page uses the same versioned points. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import "./studio.css";

  let { slug }: { slug?: string } = $props();
  const { studio: w } = pickMakerWords(getWords().locale);
  let saving = $state(false);
</script>

<article class="studio rk-solid" id="agree" data-state={saving ? "saving" : "ready"}>
  {#if slug}<div class="split"><span class="hint">{w.once}</span><a href={resolve("/make")}>{w.later}</a></div>{/if}
  <h1>{w.deal}</h1>
  {#each w.points as point (point)}
    <p><Icon name="check" /><span>{point}</span></p>
  {/each}
  {#if slug}
    <a href={resolve("/(public)/legal/maker-agreement")}>{w.read}</a>
    <form class="split" method="post" onsubmit={() => saving = true} data-state={saving ? "saving" : "ready"}>
      <a href={resolve("/make/[game]/[question=question]", { game: slug, question: "when" })}>{w.back}</a>
      <Button type="submit" state={saving ? "busy" : "rest"}>{w.agree}</Button>
    </form>
  {/if}
</article>

<style>
  p { display: grid; grid-template-columns: auto 1fr; gap: var(--space-3); }
</style>
