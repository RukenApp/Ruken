<!-- Instagram Reels, More > Report. -->
<script lang="ts">
  import ReportCard from "../../lib/ui/ReportCard.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../lib/words/creators/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import type { Place } from "./ports.ts";

  let {
    id,
    name,
    game,
    place,
    onclose,
  }: {
    id: string;
    name: string;
    game: string;
    place?: Place;
    onclose: () => void;
  } = $props();
  const words = pickCreatorsWords(getWords().locale),
    r = words.report;
  const kind = $derived(place ? "stream" : "clip");
  const choices = $derived(Object.entries(r.reasons[kind]).filter(([key]) => key !== "other"));
  const there = {
    twitch: "https://help.twitch.tv/s/article/how-to-file-a-user-report",
    kick: "https://help.kick.com/en/?q=report",
  };
  let picked = $state(""),
    other = $state(""),
    failure = $state<string>();
  let phase = $state<"rest" | "sending" | "failed" | "thanks">("rest");

  async function submit() {
    if (phase === "sending") return;
    phase = "sending";
    failure = undefined;
    try {
      const reason = choices.find(([, label]) => label === picked)?.[0] ?? "other";
      const response = await send("/api/creators/posts/" + id + "/report", {
        method: "POST",
        body: { reason, ...(reason === "other" && other && { note: other }) },
      });
      if (response.status === 409 && (await response.json()).result === "told") failure = r.told;
      phase = response.ok ? "thanks" : "failed";
    } catch {
      phase = "failed";
    }
  }
</script>

<ReportCard
  open
  title={r[kind]}
  reasons={choices.map(([, label]) => label)}
  bind:picked
  bind:other
  now={phase}
  {failure}
  {onclose}
  onsend={submit}
>
  {#snippet what()}
    {#if place}
      <div>
        <p>{r.aboutStream(name, words.places[place], game)}</p>
        <p>
          {r.thereLine(words.places[place])}
          <a href={there[place]} rel="external noreferrer" target="_blank">{r.there(words.places[place])}</a>
        </p>
      </div>
    {:else}<p>{r.aboutClip(name, game)}</p>{/if}
  {/snippet}
</ReportCard>
