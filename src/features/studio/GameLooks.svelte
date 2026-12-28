<!-- Xbox Game Pass, studio.html#live, for someone who can see numbers there and change nothing -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickStudiosWords } from "../../lib/words/studios/index.ts";
  import type { Game } from "./rooms.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  let { game }: { game: Game } = $props();
  const { locale } = getWords(), { rooms: r, studio: w, social } = pickMakerWords(locale), s = pickStudiosWords(locale);
  const live = $derived(game.state === "live"), base = $derived("/make/" + game.slug);
</script>

<RoomTop href="/make" label={w.games} />
<section id="looks" class="studio rooms rk-solid" data-state={live ? "ready" : "empty"}>
  <h1>{game.name}</h1>
  <p class="hint">{live ? s.roleLine.numbers : s.notLive}</p>
  {#if live}
    <nav class="tiles">
      <a class="panel tile" href={resolve(base + "/numbers")}><Icon name="bars" /><span class="group"><b>{r.numbers}</b><span class="hint">{r.visits}</span></span><Icon name="next" /></a>
      <a class="panel tile" href={resolve(base + "/reviews")}><Icon name="star" /><span class="group"><b>{social.reviews}</b><span class="hint">{social.reviewsHint}</span></span><Icon name="next" /></a>
    </nav>
  {/if}
</section>
