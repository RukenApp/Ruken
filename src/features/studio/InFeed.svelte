<!-- What the feed shows of a live game (studio.html#live, "In the feed"): how many are playing it now. -->
<script module lang="ts">
  /** Off, too few for a number, the number the feed shows, or null when it is on and couldn't be counted. */
  export type Pulse = "off" | "few" | number | null;
</script>

<script lang="ts">
  import { untrack } from "svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { post } from "./answers.ts";
  import "./studio.css";

  let { slug, pulse }: { slug: string; pulse: Pulse } = $props();
  const { locale } = getWords();
  const { inFeed: w, studio } = pickMakerWords(locale);
  let now = $state(untrack(() => pulse));
  let checked = $state(untrack(() => pulse !== "off"));
  let status = $state<"rest" | "saving" | "failed">("rest");
  const line = $derived(now === "off" ? w.off : now === "few" ? w.few : now === null ? w.unknown : w.on(now.toLocaleString(locale)));
  async function toggle(on: boolean) {
    status = "saving";
    try {
      now = (await post<{ pulse: Pulse }>("/api/make/" + slug + "/playing-now", { on }, studio.failed, undefined, "PUT")).pulse;
      status = "rest";
    } catch {
      status = "failed";
      checked = !on;
    }
  }
</script>

<div class="panel group" data-pulse={typeof now === "number" ? "shown" : now === "few" ? "few" : "hidden"}>
  <h2>{w.title}</h2>
  <Switch title={w.playing} {line} bind:checked state={status} onchange={toggle} />
</div>
