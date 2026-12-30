<!-- Xbox Game Pass, studio.html#laddp -->
<script lang="ts">
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import PickerList from "../../../lib/ui/PickerList.svelte";
  import SearchField from "../../../lib/ui/SearchField.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickLanguagesWords } from "../../../lib/words/gamelanguages/index.ts";
  import { allLanguages, englishName, nativeName } from "../../languages/languages.browser.ts";
  import { post } from "../answers.ts";

  let {
    open = $bindable(false),
    slug,
    ai,
    has,
    onadded,
  }: {
    open?: boolean;
    slug: string;
    ai: boolean;
    /** The codes of what the game has already. */ has: readonly string[];
    onadded: (code: string) => Promise<void> | void;
  } = $props();
  const w = pickLanguagesWords(getWords().locale),
    names = allLanguages.map(({ code, name }) => ({ value: code as string, label: name, aside: englishName(code) }));
  let picked = $state<string>(),
    looking = $state(""),
    busy = $state(false),
    problem = $state("");
  const want = $derived(looking.trim().toLowerCase());
  const shown = $derived(
    names.filter(({ value, label, aside }) => !has.includes(value) && `${label} ${aside}`.toLowerCase().includes(want)),
  );

  async function add() {
    if (!picked || busy) return;
    busy = true;
    problem = "";
    try {
      await post(`/api/make/${slug}/languages`, { language: picked }, w.wrong.failed);
      await onadded(picked);
      picked = undefined;
      looking = "";
    } catch (error) {
      problem = error instanceof Error ? error.message : w.wrong.failed;
    }
    busy = false;
  }
</script>

<Card bind:open title={w.add} {busy} scrolls>
  <div class="find" inert={busy}>
    <SearchField
      label={w.card.find}
      placeholder={w.card.find}
      bind:value={looking}
      search={shown.length ? "idle" : "nothing"}
    />
    {#if shown.length}<PickerList label={w.add} choices={shown} bind:picked search={false} />{:else}<p role="status">
        {w.card.none}
      </p>{/if}
  </div>
  {#snippet actions()}
    {#if problem}<FieldError text={problem} />{/if}
    <p class="says">{ai ? w.card.line.ai : w.card.line.own}</p>
    <Button wide state={busy ? "busy" : picked ? "rest" : "disabled"} busyWord={w.card.busy} onclick={add}>
      {picked ? w.card.yes(nativeName(picked)) : w.card.pick}
    </Button>
  {/snippet}
</Card>

<style>
  .find {
    display: grid;
    gap: var(--space-3);
    align-content: start;
  }
  p {
    margin: 0;
    color: var(--sage);
  }
</style>
