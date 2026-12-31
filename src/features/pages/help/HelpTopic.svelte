<script lang="ts">
  import { resolve } from "$app/paths";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { hides } from "../../../lib/ui/hides.ts";
  import { pickHelpWords } from "../../../lib/words/help/index.ts";
  import AnswerLinks from "./AnswerLinks.svelte";
  import { byTopic, isOpen, type Topic } from "./articles.ts";
  import StillStuck from "./StillStuck.svelte";
  import "./help.css";

  let { topic, pays = false, chat = false }: { topic: Topic; pays?: boolean; chat?: boolean } = $props();
  const w = pickHelpWords(getWords().locale);
</script>

<div class="help" data-state="ready">
  <a href={resolve("/(public)/help")}><Icon name="back" size="small" />{w.home}</a>
  <h1>{w.topics[topic]}</h1>
  <AnswerLinks ids={byTopic[topic].filter(id => isOpen(id, pays, hides))} from={topic} />
  {#if topic === "making" && !hides("store")}<a href={resolve("/(public)/legal/maker-agreement")}>{w.pay}</a>{/if}
  {#if chat}<StillStuck />{/if}
</div>
