<!-- Instagram Reels clip preferences in the Xbox Game Pass settings card. -->
<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { keepVideoQuality, pickedVideoQuality, type VideoQuality } from "../../lib/files/video-quality.ts";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickPeopleWords } from "../../lib/words/people/index.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";

  let {
    onback,
    onclose,
    sample,
  }: {
    onback: () => void;
    onclose: () => void;
    sample?: VideoQuality;
  } = $props();
  const w = pickPeopleWords(getWords().locale).video;
  const choices = [
    { value: "auto", title: w.auto, line: w.autoLine },
    { value: "save", title: w.save, line: w.saveLine },
    { value: "best", title: w.best, line: w.bestLine },
  ];
  let language = $state(false);
  let choice = $state<VideoQuality>("auto");
  let saved = $state(untrack(() => !!sample && sample !== "auto"));
  onMount(() => {
    choice = sample ?? pickedVideoQuality();
  });

  function pick(value: string) {
    if (value !== "auto" && value !== "save" && value !== "best") return;
    choice = value;
    if (!sample) keepVideoQuality(value);
    saved = true;
  }
</script>

<Card open look="solid" title={w.title} {onback} {onclose} onlanguage={() => (language = true)}>
  <div data-state={saved ? "saved" : "rest"} data-quality={choice}>
    <ChoiceList {choices} label={w.title} bind:value={() => choice, pick} />
  </div>
  {#snippet actions()}<p>{w.hint}</p>{/snippet}
</Card>
<LanguagePicker solid bind:open={language} />

<style>
  p {
    margin: 0;
    color: var(--sage);
    font: var(--weight-text) var(--text-sm) / var(--line-tight) var(--font-text);
  }
</style>
