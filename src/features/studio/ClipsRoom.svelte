<!-- Instagram Reels, studio.html#clips -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import UploadSlot from "./UploadSlot.svelte";
  import type { Game } from "./rooms.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  let {
    game,
    hint,
    fromPage = true,
    sample,
  }: {
    game: Game;
    hint: boolean;
    fromPage?: boolean;
    sample?: { upright: string; wide: string; pictures: string };
  } = $props();
  const { rooms: r, studio: w, media } = pickMakerWords(getWords().locale);
  const shapes = ["upright", "wide", "pictures"] as const;
  const back = $derived("/make/" + game.slug + (fromPage ? "/page" : ""));
</script>

<RoomTop href={back} before={fromPage ? game.name : ""} label={fromPage ? r.page : game.name} reload />
<section id="clips" class="studio rk-solid" data-state="ready">
  <h1>{r.clips}</h1>
  <p>{r.rotating}</p>
  {#if hint}<p class="panel">{media.hint}</p>{/if}
  {#each shapes as shape (shape)}
    <UploadSlot
      slug={sample ? "" : game.slug}
      {shape}
      undo
      sample={sample
        ? Array.from({ length: shape === "pictures" ? 3 : 1 }, (_, position) => ({
            key: String(position),
            position,
            poster: sample[shape],
            state: "added",
            ...(shape === "pictures" ? {} : { durationMs: 22000 }),
          }))
        : []}
    />
    {#if shape !== "upright"}<p class="hint">{shape === "pictures" ? media.keepPictures : media.keepClip}</p>{/if}
  {/each}
  <p>{media.rules}</p>
  <a data-sveltekit-reload href={resolve(back)}>{w.done}</a>
</section>
