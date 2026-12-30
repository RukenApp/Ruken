<!-- Xbox Game Pass, studio.html#golive -->
<script lang="ts">
  import { onMount } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { post } from "./answers.ts";
  import { release, type Game } from "./rooms.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  let { game, count, sample = false }: { game: Game; count: number; sample?: boolean } = $props();
  const { locale } = getWords();
  const { studio: w, rooms: r } = pickMakerWords(locale);
  let seen: Promise<boolean>;
  let failed = $state(false);
  const mark = () =>
    post("/api/make/" + game.slug + "/state", { action: "seen" }, w.failed).then(
      () => true,
      () => false,
    );
  onMount(() => {
    if (!sample) seen = mark();
  });
  async function home() {
    if (sample) return;
    if ((await seen) || (await mark())) location.assign("/make/" + game.slug);
    else failed = true;
  }
</script>

<RoomTop />
<section id="golive" class="studio rk-solid" data-state="accepted">
  <Icon name="star" size="big" filled />
  <h1>{r.accepted}</h1>
  <p>{game.soon ? r.soon(game.name, release(game.soon, locale)) : r.live(game.name, count)}</p>
  {#if game.poster}<img class="cover" src={game.poster} alt="" />{/if}
  {#if failed}<FieldError text={w.failed} />{/if}
  <Button onclick={home}>{r.home}</Button>
</section>

<style>
  #golive {
    justify-items: center;
    text-align: center;
    padding-block: var(--target-big);
  }
  #golive h1 {
    font-size: var(--title-accepted);
  }
</style>
