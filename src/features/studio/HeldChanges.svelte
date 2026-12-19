<!-- Xbox Game Pass, studio.html#r-page.changed -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { post } from "./answers.ts";
  import type { Game } from "./rooms.ts";
  import SendButton from "./SendButton.svelte";

  let { game }: { game: Game } = $props();
  const { rooms: r, studio: w, checks } = pickMakerWords(getWords().locale);
  let busy = $state(false), failed = $state(false);
  async function withdraw(part?: string) {
    busy = true;
    try {
      await post("/api/make/" + game.slug + "/state", { action: "take-back-held", part }, w.failed);
      location.reload();
    } catch {
      failed = true;
      busy = false;
    }
  }
</script>

{#if game.state === "live" && (game.parts.length || game.other || game.sent)}
  <div class="group" data-state={game.sent ? "sent" : "held"} inert={busy}>
    {#each game.parts as part (part)}
      <div class="panel split">
        <p>{r.held(part === "about" ? r.about : checks.parts[part][0].toLowerCase())}</p>
        <Button variant="link" onclick={() => withdraw(part)}>{r.back}</Button>
      </div>
    {/each}
    {#if game.other || !game.parts.length}
      <div class="panel split"><p>{r.heldAll}</p>
        <Button variant="link" onclick={() => withdraw()}>{r.backAll}</Button></div>
    {/if}
    {#if failed}<FieldError text={w.failed} />{/if}
    {#if game.sent}<strong>{r.sent}</strong>{:else}<SendButton slug={game.slug} label={r.change} />{/if}
  </div>
{/if}
