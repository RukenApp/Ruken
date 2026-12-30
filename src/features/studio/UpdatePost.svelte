<!-- Xbox Game Pass, studio.html#r-post -->
<script lang="ts">
  import { untrack } from "svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import ConfirmCard from "../../lib/ui/ConfirmCard.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { post as request } from "./answers.ts";
  import type { Game, Update } from "./rooms.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";
  import { together } from "../../lib/words/together.ts";

  let {
    game,
    post,
    pictures,
    studio,
  }: { studio: string; game: Game; post: Update | null; pictures: { key: string; src: string }[] } = $props();
  const { rooms: r, studio: w, media } = pickMakerWords(getWords().locale);
  const initial = untrack(() => post);
  let title = $state(initial?.title ?? ""),
    body = $state(initial?.body ?? "");
  let tellFollowers = $state(initial?.tellFollowers ?? false);
  let pictureKey = $state(initial?.pictureKey ?? null);
  let problem = $state(""),
    saving = $state(false),
    asking = $state(false);
  const base = $derived("/make/" + game.slug + "/page");

  async function save(remove = false) {
    if (saving) return;
    if (!remove) {
      if (!title.trim() || [...title.trim()].length > 60) return (problem = media.title);
      if (!body.trim() || [...body.trim()].length > 500) return (problem = media.body);
    }
    saving = true;
    try {
      await request(
        "/api/make/" + game.slug + "/updates",
        { id: post?.id, title, body, pictureKey, tellFollowers },
        w.failed,
        undefined,
        remove ? "DELETE" : post ? "PATCH" : "POST",
      );
      location.assign(base);
    } catch (e) {
      problem = e instanceof Error ? e.message : w.failed;
      saving = asking = false;
    }
  }
</script>

<RoomTop href={base} before={game.name} label={r.page} inert={asking} />
<form
  id="r-post"
  class="studio rk-solid"
  inert={asking}
  data-state={saving ? "saving" : problem ? "failed" : "ready"}
  onsubmit={event => {
    event.preventDefault();
    void save();
  }}
>
  <h1>{post ? r.changePost : r.post}</h1>
  <TextField label={r.title} bind:value={title} hint={w.letters([...title].length, 60)} />
  <TextArea label={r.news} bind:value={body} hint={together(r.body, w.letters([...body].length, 500))} />
  <div class="group">
    <h2>{r.picture}</h2>
    <div class="strip">
      {#each pictures as { key, src }, i (key)}
        <Button
          variant={pictureKey === key ? "main" : "quiet"}
          aria-pressed={pictureKey === key}
          onclick={() => (pictureKey = key === pictureKey ? null : key)}
        >
          <img {src} alt={w.picture(i + 1)} />
          {#if pictureKey === key}<Icon name="check" size="small" />{/if}
        </Button>
      {/each}
    </div>
    {#if pictureKey}<Button variant="plain" onclick={() => (pictureKey = null)}>{w.remove}</Button>{/if}
  </div>
  <div class="panel">
    <Switch title={r.tellFollowers} line={r.tellFollowersHint(studio)} bind:checked={tellFollowers} />
  </div>
  {#if problem}<FieldError text={problem} />{/if}
  <Button type="submit" state={saving ? "busy" : "rest"}>{w.save}</Button>
  {#if post}<Button variant="remove" onclick={() => (asking = true)}>{r.delete}</Button>{/if}
</form>
<ConfirmCard
  bind:open={asking}
  question={r.deleteAsk}
  line={r.deleteHelp}
  yes={r.delete}
  keep={w.keep}
  danger
  state={saving ? "busy" : "rest"}
  onyes={() => save(true)}
/>

<style>
  .strip {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  img {
    width: var(--target);
    height: var(--target-small);
    object-fit: cover;
    border-radius: var(--radius-box);
  }
</style>
