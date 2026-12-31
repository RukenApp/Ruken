<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import SearchField from "../../../lib/ui/SearchField.svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickSettingsWords } from "../../../lib/words/settings/index.ts";
  import { hides } from "../../../lib/ui/hides.ts";
  import { pickHelpWords } from "../../../lib/words/help/index.ts";
  import AnswerLinks from "./AnswerLinks.svelte";
  import { topicsOf, featured } from "./articles.ts";
  import { search } from "./search.ts";
  import StillStuck from "./StillStuck.svelte";
  import "./help.css";

  const about = pickSettingsWords(getWords().locale).about;
  const w = pickHelpWords(getWords().locale);
  const icons = { "signing-in": "phone", playing: "play", safety: "flag", buying: "bag", making: "code" } as const;
  let {
    initialQuery = "",
    pays = false,
    chat = false,
  }: { initialQuery?: string; pays?: boolean; chat?: boolean } = $props();
  let query = $state(untrack(() => initialQuery));
  let field: HTMLDivElement;
  const results = $derived(search(query, w, pays, hides));
  const resultState = $derived(!query.trim() ? "idle" : results.length ? "some" : "none");
</script>

<div class="help" data-state="ready">
  <h1>{w.title}</h1>
  <div bind:this={field} class="rk-light-fields" data-state={resultState}>
    <SearchField bind:value={query} label={w.search} placeholder={w.search} />
  </div>
  {#if resultState === "idle"}
    <!-- Chips are destinations here. Keep native links so they work before hydration and in a new tab. -->
    <div class="topics rk-chips">
      {#each topicsOf(hides) as topic (topic)}
        <a class="rk-chip" href={resolve("/(public)/help/topic/[topic=topic]", { topic })}>
          <span><Icon name={icons[topic]} /></span>{w.topics[topic]}
        </a>
      {/each}
    </div>
    <h2>{w.often}</h2>
    <AnswerLinks ids={featured} />
    <a href={resolve("/(public)/about")}>{about}</a>
  {:else if resultState === "some"}
    <AnswerLinks ids={results} preview />
  {:else}
    <p role="status">{w.none}</p>
    <Button
      onclick={() => {
        query = "";
        field.querySelector("input")?.focus();
      }}
    >
      {w.reset}
    </Button>
  {/if}
  {#if chat}<StillStuck />{/if}
</div>

<style>
  .help .topics {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
  }
  .topics a {
    min-width: 0;
    min-height: var(--target-big);
    padding: var(--space-3);
    border-radius: var(--radius-small);
    background: var(--felt-raised);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-lg)/var(--line-tight) var(--font-text);
  }
  span {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--target-small);
    height: var(--target-small);
    border-radius: var(--radius-field);
    background: var(--felt);
    color: var(--pay-light);
  }
  @media (max-width: 34rem) {
    .topics a {
      flex-direction: column;
      justify-content: center;
      text-align: center;
      font-size: var(--text-md);
    }
  }
</style>
