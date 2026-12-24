<!-- Steam reviews in an Xbox Game Pass card. Drafts live only in this tab. -->
<script module lang="ts">
  import { SvelteMap } from "svelte/reactivity";
  import type { ReviewInput } from "./reviews.browser.ts";
  const drafts = new SvelteMap<string, ReviewInput>();
</script>
<script lang="ts">
  import { onDestroy, onMount, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Stars from "../../lib/ui/Stars.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickReviewWords } from "../../lib/words/reviews/index.ts";
  import { loadLookAgain } from "../actions/actions.browser.ts";
  import { minimumSeconds, mutation, save, type Summary } from "./reviews.browser.ts";

  let { data, ondone, initial, embedded = false }: { embedded?: boolean; data: Summary; ondone: (message: string) => void;
    initial?: "posting" | "deleting" | "failed" | "no-stars" | "starred" } = $props();
  const words = getWords(), w = pickReviewWords(words.locale);
  const { mine, seconds, draftKey } = untrack(() => data);
  const key = draftKey && draftKey + ":" + (mine?.id ?? "");
  let stars = $state(untrack(() => mine?.stars ?? (initial && initial !== "no-stars" ? 4 : 0)));
  let tellAFriend = $state(mine?.tellAFriend ?? null);
  let text = $state(mine?.words ?? "");
  let showsPlayed = $state(mine?.showsPlayed ?? true);
  let phase = $state<string>(untrack(() => initial === "starred" ? "" : initial ?? ""));
  const busy = $derived(phase === "posting" || phase === "deleting");
  const wait = Math.ceil((minimumSeconds - seconds) / 60);
  const formState = $derived(phase === "no-stars" && stars ? "starred" : phase || (mine ? "changing" : stars ? "starred" : "blank"));
  const action = mutation();
  let saved = false;
  onDestroy(action.leave);
  onMount(() => {
    const draft = key && drafts.get(key);
    if (draft) {
      ({ stars, tellAFriend, showsPlayed } = draft);
      text = draft.words ?? "";
    }
    return () => {
      // Its words aren't here while it is hidden, so there is nothing to keep, and they are there again once it shows.
      if (key && !saved && !mine?.hidden) drafts.set(key, { stars, tellAFriend, showsPlayed, words: text });
    };
  });
  function submit(remove = false) {
    if (busy) return;
    if (!remove && !stars) { phase = "no-stars"; return; }
    const input = remove ? null : { stars, tellAFriend, showsPlayed, words: text.trim() || null };
    phase = remove ? "deleting" : "posting";
    action.run(JSON.stringify(input), async id => (await save(data.slug, id, input)).ok, ok => {
      if (!ok) { phase = "failed"; return; }
      saved = true;
      if (key) drafts.delete(key);
      ondone(remove ? w.deleted : mine ? w.saved : w.posted);
    });
  }
</script>
<section class:embedded data-review-form data-state={data.maker || wait > 0 ? "cant-yet" : formState}>
  {#if !embedded}<h2>{mine ? w.change : w.write}</h2>{/if}
  {#if data.maker || wait > 0}<p>{data.maker ? w.makerNote : w.wait(wait)}</p>
  {:else}
    {#if mine?.hidden === "checking"}<p>{words.common.checking}</p>
    {:else if mine?.hidden}<p>{w.takenDown}</p>{#await loadLookAgain() then LookAgain}<LookAgain kind="review" id={mine.id} />{/await}
    {:else}
      <div inert={busy}>
        <b>{w.how}</b>
        <Stars pick bind:value={stars} label={w.how} />
        <span aria-live="polite">{stars ? w.picked(words.stars.pick(stars), w.stars[stars - 1]!) : w.pick}</span>
        {#if phase === "no-stars" && !stars}<strong role="alert">{w.missing}</strong>{/if}
        <b>{w.friend}</b>
        <div class="choices">
          {#each [true, false] as answer (answer)}
            <Button variant={tellAFriend === answer ? "main" : "quiet"} aria-pressed={tellAFriend === answer}
              onclick={() => tellAFriend = tellAFriend === answer ? null : answer}>{answer ? w.yes : w.no}</Button>
          {/each}
        </div>
        <TextArea hint={w.beKind} label={w.thought} placeholder={w.placeholder} bind:value={text} most={500} rows={3} />
        <Switch title={w.show(w.time(seconds))} bind:checked={showsPlayed} />
      </div>
      <Button wide variant={!stars && !busy && phase !== "failed" ? "quiet" : "main"}
        state={phase === "failed" ? "failed" : phase === "posting" ? "busy" : busy ? "disabled" : "rest"} onclick={() => submit()}>{mine ? w.save : w.post}</Button>
    {/if}
    {#if phase === "failed"}<strong role="alert">{mine ? w.saveFailed : w.failed} {w.checkConnection}</strong>{/if}
    {#if mine}<Button wide variant="remove" state={phase === "deleting" ? "busy" : busy ? "disabled" : "rest"} onclick={() => submit(true)}>{w.remove}</Button>{/if}
  {/if}
</section>
<style>
  section, div { display: grid; gap: var(--space-3); grid-template-columns: minmax(0, 1fr); }
  section { max-width: var(--card-width-upright); margin: auto; background: var(--felt); padding: var(--space-3); border-radius: var(--radius-card); }
  .embedded { background: var(--pg-card); }
  h2 { margin: 0; font: var(--weight-text) var(--title-sm)/var(--line-tight) var(--font-display); }
  .choices { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  section :global(.stars) { justify-content: space-between; }
  [role="alert"] { color: var(--coral); }
</style>
