<!-- Xbox Game Pass, studio.html#r-page.changed. For a studio's team it says who changed each part and what an Owner said, and someone who can edit asks one here. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickChangesWords } from "../../lib/words/changes/index.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { post } from "./answers.ts";
  import OwnerSaid from "./OwnerSaid.svelte";
  import type { Asked, Game } from "./rooms.ts";
  import SendButton from "./SendButton.svelte";

  let { game, asked = null }: { game: Game; asked?: Asked } = $props();
  const { locale } = getWords(),
    { rooms: r, studio: w, checks } = pickMakerWords(locale),
    c = pickChangesWords(locale);
  /** Its files are an Owner's to take back, and nothing is while Ruken checks what one said yes to. */
  const edits = $derived(!!asked?.edits),
    files = $derived(game.parts.some(part => part === "files" || part === "other_websites"));
  const mayTake = $derived(
    (part?: string) => !edits || (!game.sent && (part ? part !== "files" && part !== "other_websites" : !files)),
  );
  const open = $derived(!!asked?.ask && !asked.ask.back);
  let busy = $state(false),
    problem = $state("");
  async function withdraw(part?: string) {
    busy = true;
    try {
      await post("/api/make/" + game.slug + "/state", { action: "take-back-held", part }, w.failed);
      location.reload();
    } catch (e) {
      problem = e instanceof Error ? e.message : w.failed;
      busy = false;
    }
  }
</script>

{#if game.state === "live" && (game.parts.length || game.other || game.sent)}
  <div class="group" data-state={game.sent ? "sent" : open ? "asked" : "held"} inert={busy}>
    <OwnerSaid {asked} />
    {#each game.parts as part (part)}
      <div class="panel split">
        <div class="group">
          <p>{r.held(part === "about" ? r.about : checks.parts[part][0].toLowerCase())}</p>
          {#if asked?.who[part]}<p class="hint">{c.mine.by(asked.who[part])}</p>{/if}
        </div>
        {#if mayTake(part)}<Button variant="link" onclick={() => withdraw(part)}>{r.back}</Button>{/if}
      </div>
    {/each}
    {#if game.other || !game.parts.length}
      <div class="panel split">
        <p>{r.heldAll}</p>
        {#if mayTake()}<Button variant="link" onclick={() => withdraw()}>{r.backAll}</Button>{/if}
      </div>
    {/if}
    {#if problem}<FieldError text={problem} />{/if}
    {#if game.sent}<strong>{r.sent}</strong>{#if edits}<p class="hint">{c.mine.checking}</p>{/if}
    {:else if edits}
      {#if open}<p role="status">{c.mine.asked}</p>{:else}<p class="hint">{c.mine.unasked}</p>
        <SendButton slug={game.slug} seen={game.seen} label={asked?.ask ? c.mine.again : c.mine.ask} />{/if}
    {:else if asked?.waits}<a class="act main" href={resolve("/make/" + game.slug + "/ok")}>{c.look}</a>
    {:else}<SendButton slug={game.slug} seen={game.seen} label={r.change} />{/if}
  </div>
{/if}
