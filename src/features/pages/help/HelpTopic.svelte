<script lang="ts">
  import { resolve } from "$app/paths";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickHelpWords } from "../../../lib/words/help/index.ts";
  import SiteFoot from "../SiteFoot.svelte";
  import AnswerLinks from "./AnswerLinks.svelte";
  import { byTopic, type Topic } from "./articles.ts";
  import "./help.css";

  let { topic }: { topic: Topic } = $props();
  const w = pickHelpWords(getWords().locale);
</script>

<div class="help" data-state="ready">
  <h1>{w.topics[topic]}</h1>
  <AnswerLinks ids={byTopic[topic]} from={topic} />
  {#if topic === "making"}<a href={resolve("/legal/maker-agreement")}>{w.pay}</a>{/if}
</div>
<SiteFoot />
