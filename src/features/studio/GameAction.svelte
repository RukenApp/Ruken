<!-- Xbox Game Pass, studio.html#takeoffp and #throwq -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import ConfirmCard from "../../lib/ui/ConfirmCard.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { post } from "./answers.ts";
  import type { Game } from "./rooms.ts";

  let {
    game,
    action,
    open = $bindable(false),
    inactive = false,
  }: { game: Game; action: "take-off" | "put-back" | "throw-away"; open?: boolean; inactive?: boolean } = $props();
  const { studio: w, rooms: r } = pickMakerWords(getWords().locale);
  const copy = $derived({
    "take-off": [r.off(game.name), r.offAsk(game.name), r.offHelp, r.take, r.keep],
    "put-back": [r.put, r.putAsk, r.putHelp, r.put, w.cancel],
    "throw-away": [w.throw, r.throw(game.name), r.lost, w.throw, w.keep],
  } as const);
  let busy = $state(false);
  let problem = $state("");
  async function change() {
    busy = true;
    try {
      await post("/api/make/" + game.slug + "/state", { action }, w.failed);
      location.assign(action === "throw-away" ? "/make" : "/make/" + game.slug);
    } catch (e) {
      open = busy = false;
      problem = e instanceof Error ? e.message : w.failed;
    }
  }
</script>

{#if problem}<FieldError text={problem} />{/if}
<Button inert={open || inactive} variant={action === "put-back" ? "main" : "remove"} onclick={() => (open = true)}>
  {copy[action][0]}
</Button>
<ConfirmCard
  bind:open
  question={copy[action][1]}
  line={copy[action][2]}
  yes={copy[action][3]}
  keep={copy[action][4]}
  danger={action === "throw-away"}
  state={busy ? "busy" : "rest"}
  onyes={change}
/>
