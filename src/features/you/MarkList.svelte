<!-- Instagram Reels private collections. -->
<script lang="ts">
  import { page } from "$app/state";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Tabs from "../../lib/ui/Tabs.svelte";
  import { hides } from "../../lib/ui/hides.ts";
  import MarkGrid from "./MarkGrid.svelte";
  import PrivateLine from "./PrivateLine.svelte";
  import { visit, words, type Marked } from "./controls.svelte.ts";

  let language = $state(false);
  const w = words();
  let { load, tab, games }: { load?: "loading" | "failed"; tab: keyof typeof w.lists; games: Marked } = $props();
  const off = { reposts: hides("reposts"), sent: hides("friends") } as Partial<Record<string, boolean>>;
  const tabs = Object.entries(w.lists)
    .filter(([value]) => !off[value])
    .map(([value, label]) => ({ value, label }));
</script>

<Card open onlanguage={() => (language = true)} look="solid" title={w.title} onclose={() => visit("/me")}>
  <section data-you="lists" data-tab={tab} data-state={load ?? (games.length ? "ready" : "empty")}>
    <PrivateLine studio={!!page.data.using} />
    <Tabs manual {tabs} label={w.title} value={tab} onchange={next => visit("/me/" + next)} />
    <MarkGrid {load} {tab} {games} />
  </section>
</Card>
<LanguagePicker solid bind:open={language} />

<style>
  section {
    display: grid;
    gap: var(--space-3);
  }
  section :global(.rk-tab) {
    font-size: var(--text-sm);
    padding: 0;
  }
  section :global(.rk-tab svg) {
    display: none;
  }
</style>
