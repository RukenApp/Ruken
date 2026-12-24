<!-- Instagram Reels, #fanclip.report and More. -->
<script lang="ts">
  import { page } from "$app/state";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ShareCard from "../../lib/ui/ShareCard.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../lib/words/creators/index.ts";
  import { changeLimit } from "../people/people.browser.ts";
  import type { FeedClip } from "./service.ts";
  import { shareVia } from "./share.ts";

  let { item, share, onclose, onhide }: { item: FeedClip; share: boolean; onclose: () => void; onhide: () => void } = $props();
  const ui = getWords(), words = pickCreatorsWords(ui.locale), w = words.feed;
  const post = $derived(item.post!), who = $derived(post.creator), kind = $derived(post.kind);
  const link = $derived(page.url.origin + "/c/" + post.id);
  let report = $state(false), phase = $state<"rest" | "sending" | "failed">("rest");

  async function submit() {
    if (phase === "sending") return;
    phase = "sending";
    try {
      if (who.handle) await changeLimit(who.handle, { kind: "mute", on: true }, crypto.randomUUID());
      onhide();
    } catch { phase = "failed"; }
  }
</script>

{#if share || who.mine}
  <ShareCard open linkAlone name={item.name} {link} {onclose} onway={key => shareVia(key, w.preview[kind], link)} />
{:else if report}
  {#await import("../creators/creators.browser.ts") then { ClipReport }}
    <ClipReport id={post.id} name={who.name} game={item.name} place={post.stream?.place} {onclose} />
  {/await}
{:else}
  <Card open beside title={ui.rail.more} look="glass" {onclose} busy={phase === "sending"}>
    <Button variant="plain" wide onclick={() => { phase = "rest"; report = true; }}>{w.report[kind]}</Button>
    <Button variant="plain" wide onclick={submit}>{w.notForMe}</Button>
    {#if who.handle}<Button variant="plain" wide onclick={submit}>{w.stop[kind](who.name)}</Button><p>{w.stopLine}</p>{/if}
    {#if phase === "failed"}<p role="alert">{ui.common.didntSave}</p>{/if}
  </Card>
{/if}
