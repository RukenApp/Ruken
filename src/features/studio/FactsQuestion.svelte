<!-- Xbox Game Pass, studio.html#q-facts -->
<script lang="ts">
  import Chips from "../../lib/ui/Chips.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { languageNames } from "../games/games.browser.ts";
  import { chips, type Form } from "./answers.ts";

  let { form = $bindable() }: { form: Form } = $props();
  const { locale } = getWords(),
    { studio: w, questions: q } = pickMakerWords(locale);
</script>

{#snippet picks(
  label: string,
  choices: Record<string, string>,
  key: "controls" | "languages" | "playerModes" | "serverAreas" | "goodToKnow",
  fixed?: string,
)}
  <div class="group">
    <h2>{label}</h2>
    <Chips
      {label}
      many
      chips={chips(choices)}
      bind:value={
        () => form[key],
        values => {
          form[key] = fixed && !values.includes(fixed) ? [fixed, ...values] : values;
          if (key === "playerModes" && !values.includes("online")) form.serverAreas = [];
        }
      }
    />
  </div>
{/snippet}

<p>{w.facts}</p>
{@render picks(q.playsWith, w.controls, "controls", "gamepad")}
{@render picks(q.howMany, q.playerModes, "playerModes")}
{#if form.playerModes.includes("online")}{@render picks(q.servers(form.name), w.areas, "serverAreas")}{/if}
{@render picks(q.languages, languageNames(locale), "languages", "en")}
<div class="group">
  <h2>{q.internet(form.name)}</h2>
  <Chips
    label={q.internet(form.name)}
    chips={chips({ yes: w.yes, no: w.no })}
    value={form.playsOffline === null ? [] : [form.playsOffline ? "yes" : "no"]}
    onpick={id => (form.playsOffline = id === "yes")}
  />
</div>
{@render picks(q.also, w.good, "goodToKnow")}
