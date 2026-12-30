<!-- Xbox Game Pass age marks, studio.html#q-age -->
<script lang="ts">
  import Chips from "../../lib/ui/Chips.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { CONTENT, ageFrom, type ContentAnswers } from "../games/games.browser.ts";
  import type { Form } from "./answers.ts";

  let { form = $bindable() }: { form: Form } = $props();
  const words = getWords();
  const { studio: w, content: c } = pickMakerWords(words.locale);
  const topics = Object.keys(CONTENT) as (keyof ContentAnswers)[];
  const age = $derived(ageFrom(form.contentAnswers));
</script>

<div class="stack" data-content="" data-state={age.replace("_", "-")}>
  <p>{w.age}</p>
  {#each topics as topic (topic)}
    <div class="group">
      <h2>{c.topics[topic]}</h2>
      <Chips
        label={c.topics[topic]}
        chips={Object.keys(CONTENT[topic]).map(value => ({ value, label: c.choices[value as keyof typeof c.choices] }))}
        value={[form.contentAnswers[topic]]}
        onpick={value => (form.contentAnswers = { ...form.contentAnswers, [topic]: value })}
      />
      {#if form.contentAnswers[topic] === "explicit"}<FieldError text={c.explicit} />
      {:else if form.contentAnswers[topic] === "real"}<FieldError text={c.gambling} />{/if}
    </div>
  {/each}
  <TextField label={c.note} bind:value={form.contentNote} hint={w.letters([...form.contentNote].length, 100)} />
  {#if age !== "refused"}
    <div class="panel group" role="status">
      <h2>{words.gamePage.ages[age]}</h2>
      <p>
        {[
          ...topics
            .map(t => form.contentAnswers[t])
            .filter(value => value !== "none")
            .map(value => c.choices[value]),
          form.contentNote,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
    </div>
  {/if}
</div>
