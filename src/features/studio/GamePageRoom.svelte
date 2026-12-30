<!-- Xbox Game Pass, studio.html#r-page -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import AnswerList from "./AnswerList.svelte";
  import HeldChanges from "./HeldChanges.svelte";
  import type { Asked, Game, Summary, Update } from "./rooms.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  let {
    game,
    asked = null,
    answers,
    posts,
  }: { game: Game; asked?: Asked; answers: Summary; posts: Update[] } = $props();
  const { rooms: r, studio: w } = pickMakerWords(getWords().locale);
  const base = $derived("/make/" + game.slug);
</script>

<RoomTop href={base} label={game.name}>
  {#snippet buttons()}<a href={resolve("/g/[slug]", { slug: game.slug })}>{r.see}</a>{/snippet}
</RoomTop>
<section id="r-page" class="studio rk-solid" data-state={game.sent ? "sent" : "ready"}>
  <div class="group">
    <h1>{r.page}</h1>
    <p>{r.room(game.name)}</p>
  </div>
  <HeldChanges {game} {asked} />
  <div class="columns">
    <div class="panel sheet">
      {#if game.poster}<img class="cover" src={game.poster} alt="" />{/if}
      <h2>{r.news}</h2>
      {#each posts as item (item.id)}
        <div class="row">
          <div class="group"><b>{item.title}</b><span class="hint">{item.waiting ? w.waiting : r.onPage}</span></div>
          <a class="act" href={resolve(base + "/page/post?id=" + encodeURIComponent(item.id))}>{w.change}</a>
        </div>
      {:else}<p class="hint">{r.empty}</p>{/each}
      <a class="act" href={resolve(base + "/page/post")}><Icon name="plus" />{r.post}</a>
    </div>
    <AnswerList slug={game.slug} {answers} from="page" edits={asked?.edits} />
  </div>
</section>
