<!-- Instagram Reels, #fanclip.report and More. -->
<script lang="ts">
  import { page } from "$app/state";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ReportCard from "../../lib/ui/ReportCard.svelte";
  import ShareCard from "../../lib/ui/ShareCard.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../lib/words/creators/index.ts";
  import { changeLimit } from "../people/people.browser.ts";
  import { send } from "../actions/actions.browser.ts";
  import type { FeedClip } from "./service.ts";
  import { shareVia } from "./share.ts";

  let { item, share, onclose, onhide }: { item: FeedClip; share: boolean; onclose: () => void; onhide: () => void } = $props();
  const ui = getWords(), words = pickCreatorsWords(ui.locale), w = words.feed, r = words.report;
  const post = $derived(item.post!), who = $derived(post.creator), kind = $derived(post.kind);
  const link = $derived(page.url.origin + "/c/" + post.id);
  let report = $state(false), phase = $state<"rest" | "sending" | "failed" | "thanks">("rest");
  let picked = $state(""), other = $state("");
  const choices = $derived(Object.entries(r.reasons[kind]).filter(([key]) => key !== "other"));

  async function submit() {
    if (phase === "sending") return;
    phase = "sending";
    try {
      if (report) {
        const reason = choices.find(([, label]) => label === picked)?.[0] ?? "other";
        const response = await send("/api/creators/posts/" + post.id + "/report", {
          method: "POST", body: { reason, ...(other && { note: other }) },
        });
        phase = response.ok ? "thanks" : "failed";
      } else {
        if (who.handle) await changeLimit(who.handle, { kind: "mute", on: true }, crypto.randomUUID());
        onhide();
      }
    } catch { phase = "failed"; }
  }
</script>

{#if share}
  <ShareCard open linkAlone name={item.name} {link} {onclose} onway={key => shareVia(key, w.preview[kind], link)} />
{:else if report}
  <ReportCard open title={r[kind]} reasons={choices.map(([, label]) => label)} bind:picked bind:other now={phase} {onclose} onsend={submit}>
    {#snippet what()}<p>{post.stream ? r.aboutStream(who.name, words.places[post.stream.place], item.name) : r.aboutClip(who.name, item.name)}</p>{/snippet}
  </ReportCard>
{:else}
  <Card open beside title={ui.rail.more} look="glass" {onclose} busy={phase === "sending"}>
    <Button variant="plain" wide onclick={() => { phase = "rest"; report = true; }}>{w.report[kind]}</Button>
    {#if !who.mine}
      <Button variant="plain" wide onclick={submit}>{w.notForMe}</Button>
      {#if who.handle}<Button variant="plain" wide onclick={submit}>{w.stop[kind](who.name)}</Button><p>{w.stopLine}</p>{/if}
    {/if}
    {#if phase === "failed"}<p role="alert">{ui.common.didntSave}</p>{/if}
  </Card>
{/if}
