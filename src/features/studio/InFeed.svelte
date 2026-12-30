<!-- Xbox Game Pass, studio.html#live. Each switch can open independently. -->
<script module lang="ts">
  /** Off, too few for a number, the number the feed shows, or null when it is on and couldn't be counted. */
  export type Pulse = "off" | "few" | number | null;
</script>

<script lang="ts">
  import { untrack } from "svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import GameCard from "./creator/GameCard.svelte";
  import type { FanSetting } from "../creators/creators.browser.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { post } from "./answers.ts";
  import "./studio.css";

  let {
    slug,
    name,
    away,
    pulse,
    fans,
    fanQuestion,
  }: {
    slug: string;
    name: string;
    away: boolean;
    pulse?: Pulse;
    fans?: FanSetting;
    fanQuestion?: boolean;
  } = $props();
  const { locale } = getWords();
  const { inFeed: w, studio } = pickMakerWords(locale);
  let now = $state<Pulse>(untrack(() => (pulse === undefined ? "off" : pulse)));
  let checked = $state(untrack(() => pulse !== "off"));
  let status = $state<"rest" | "saving" | "failed">("rest");
  const line = $derived(
    now === "off" ? w.off : now === "few" ? w.few : now === null ? w.unknown : w.on(now.toLocaleString(locale), now),
  );
  const mark = $derived(typeof now === "number" ? "shown" : now === "few" ? "few" : "hidden");
  async function toggle(on: boolean) {
    status = "saving";
    try {
      now = (
        await post<{ pulse: Pulse }>("/api/make/" + slug + "/playing-now", { on }, studio.failed, undefined, "PUT")
      ).pulse;
      status = "rest";
    } catch {
      status = "failed";
      checked = !on;
    }
  }
</script>

<div class="panel group" id="in-feed" data-pulse={!fans && pulse !== undefined ? mark : undefined}>
  <h2>{w.title}</h2>
  {#if fans}<GameCard {slug} {name} {away} {fans} question={fanQuestion} />{/if}
  {#if pulse !== undefined}
    <div data-pulse={fans ? mark : undefined}>
      <Switch title={w.playing} {line} bind:checked state={status} onchange={toggle} />
    </div>
  {/if}
</div>
