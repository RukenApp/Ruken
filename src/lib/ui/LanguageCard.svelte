<!-- Picking a language (components.md section 3): the list, typing in the search, nothing found, picked; in Settings
     it also shows saving and didn't save. Opened by the LanguageButton on any page or card. -->
<script lang="ts">
  import Card from "./Card.svelte";
  import FieldError from "./FieldError.svelte";
  import PickerList from "./PickerList.svelte";
  import SearchField from "./SearchField.svelte";
  import Spinner from "./Spinner.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    open = $bindable(false),
    solid = false,
    languages,
    picked = $bindable(),
    looking = $bindable(""),
    now = "rest",
    onpick,
    onclose,
  }: {
    open?: boolean;
    solid?: boolean;
    /** Each language in its own words, with its English name aside where that helps. */
    languages: { value: string; label: string; aside?: string }[];
    picked?: string;
    looking?: string;
    now?: "rest" | "saving" | "failed";
    onpick?: (value: string) => void;
    onclose?: () => void;
  } = $props();
  const l = words.languageCard;
  const want = $derived(looking.trim().toLowerCase());
  const shown = $derived(
    want === "" ? languages : languages.filter(one => `${one.label} ${one.aside ?? ""}`.toLowerCase().includes(want)),
  );
  const look = $derived(
    now !== "rest"
      ? now
      : shown.length === 0
        ? "nothing"
        : want !== ""
          ? "typing"
          : picked === undefined
            ? "list"
            : "picked",
  );
</script>

<Card lightFields look={solid ? "solid" : "card"} bind:open title={l.title} {onclose}>
  <div class="language" data-state={look}>
    <SearchField label={l.find} placeholder={l.find} bind:value={looking} />
    {#if shown.length === 0}
      <p class="none" role="status">{l.none}</p>
    {:else}
      <PickerList label={l.title} choices={shown} bind:picked search={false} {onpick} />
    {/if}
    {#if now === "saving"}<p class="saving" role="status"><Spinner />{words.common.saving}</p>{/if}
    {#if now === "failed"}<FieldError text={words.common.didntSave} />{/if}
  </div>
</Card>

<style>
  .language {
    display: grid;
    gap: var(--space-3);
  }
  .none {
    color: var(--sage);
  }
  .saving {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--sage);
  }
</style>
