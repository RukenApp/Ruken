<!-- Xbox Game Pass Studio, studio.html#r-reviews and #r-talks -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { loadPostReport } from "../actions/actions.browser.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  let {
    slug,
    name,
    kind,
    next,
    state: phase,
    children,
  }: {
    slug: string;
    name: string;
    kind: "review" | "talk";
    next?: string | null;
    state: string;
    children: Snippet<[(id: string) => void]>;
  } = $props();
  const words = getWords(),
    w = pickMakerWords(words.locale).social;
  let language = $state(false);
  let report = $state<{ id: string; load: ReturnType<typeof loadPostReport> }>();
  function flag(id: string) {
    report = { id, load: loadPostReport() };
  }
</script>

<RoomTop href={"/make/" + slug} label={name} />
<section class="studio social rk-solid" data-social={kind} data-state={phase}>
  <h1>{kind === "review" ? w.reviews : w.talks}</h1>
  {#if phase === "empty"}<p class="panel">{kind === "review" ? w.noReviews : w.noTalks}</p>{/if}
  {@render children(flag)}
  {#if next}<a href={resolve("/make/" + slug + "/" + kind + "s?cursor=" + encodeURIComponent(next))}>
      {w.more}<Icon name="next" />
    </a>{/if}
</section>
{#if report}
  {#await report.load then PostReport}
    <PostReport {kind} id={report.id} onclose={() => (report = undefined)} onlanguage={() => (language = true)} />
  {:catch}
    <Button onclick={() => report && flag(report.id)}>{words.common.tryAgain}</Button>
  {/await}
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}
