<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import Banner from "../lib/ui/Banner.svelte";
  import ClipPlayer from "../lib/ui/ClipPlayer.svelte";
  import ClipThumb from "../lib/ui/ClipThumb.svelte";
  import MediaStrip from "../lib/ui/MediaStrip.svelte";
  import MediaViewer from "../lib/ui/MediaViewer.svelte";
  import SongChip from "../lib/ui/SongChip.svelte";
  import Scene from "./Scene.svelte";
  import Stage from "./Stage.svelte";
  import tall from "./clips/ladder/tall/240.mp4";
  import wide from "./clips/wide.mp4";
  import widePoster from "./clips/ladder/wide/poster.jpg";
  import tallPoster from "./clips/ladder/tall/poster.jpg";

  // Reference: Instagram Reels (clips), Linktree (a page's banner and song). Words here are sample data.
  const { Story } = defineMeta({ title: "Clips/Clips" });
  const items = [
    { kind: "video" as const, length: "0:12", label: "Moss Runner trailer", src: wide },
    { kind: "picture" as const, label: "Level 4" },
    { kind: "picture" as const, label: "The frog hat" },
    { kind: "picture" as const, label: "Boss fight" },
    { kind: "picture" as const, label: "Map" },
  ];
  const tones = ["moss", "daylight", "dusk", "coral", "moss"] as const;
</script>

{#snippet still(item: { label: string }, at: number)}<Scene tone={tones[at] ?? "moss"} label={item.label} />{/snippet}

<Story asChild name="ClipPlayer, wide contained in upright">
  <Stage>
    <div class="upright"><ClipPlayer contained {wide} poster={widePoster} label="Moss Runner" loop /></div>
  </Stage>
</Story>
<Story asChild name="ClipPlayer, upright contained in wide">
  <Stage>
    <div class="wide"><ClipPlayer contained {tall} poster={tallPoster} label="Moss Runner" loop /></div>
  </Stage>
</Story>
<Story asChild name="ClipPlayer, playing" tags={["pad-only"]}>
  <Stage><ClipPlayer {tall} label="Moss Runner" now="playing" /></Stage>
</Story>
<Story asChild name="ClipPlayer, running for real"><Stage><ClipPlayer {wide} label="Moss Runner" /></Stage></Story>
<Story asChild name="ClipPlayer, loading">
  <Stage><ClipPlayer {tall} label="Moss Runner" now="loading">{#snippet still()}<Scene />{/snippet}</ClipPlayer></Stage>
</Story>
<Story asChild name="ClipPlayer, paused, with controls">
  <Stage><ClipPlayer {wide} label="Moss Runner" now="paused" controls /></Stage>
</Story>
<Story asChild name="ClipPlayer, ended">
  <Stage><ClipPlayer {wide} label="Moss Runner" now="ended" controls /></Stage>
</Story>
<Story asChild name="ClipPlayer, didn't play">
  <Stage><ClipPlayer {wide} label="Moss Runner" now="failed" /></Stage>
</Story>
<Story asChild name="ClipThumb, video">
  <Stage>
    <ClipThumb label="Moss Runner trailer" length="0:12" onclick={() => {}}>
      {#snippet picture()}<Scene />{/snippet}
    </ClipThumb>
  </Stage>
</Story>
<Story asChild name="ClipThumb, picture, picked">
  <Stage>
    <ClipThumb kind="picture" on label="Level 4" onclick={() => {}}>
      {#snippet picture()}<Scene tone="daylight" />{/snippet}
    </ClipThumb>
  </Stage>
</Story>
<Story asChild name="MediaStrip, with more">
  <Stage column><MediaStrip {items} shown={3} {still} onmore={() => {}} /></Stage>
</Story>
<Story asChild name="MediaViewer, a picture">
  <Stage><MediaViewer open {items} at={1} {still} onshare={() => {}} /></Stage>
</Story>
<Story asChild name="MediaViewer, a video">
  <Stage><MediaViewer open {items} at={0} now="paused" {still} onshare={() => {}} /></Stage>
</Story>
<Story asChild name="MediaViewer, an upright video">
  <Stage>
    <MediaViewer
      open
      items={[
        { kind: "video", label: "Moss Runner trailer", src: tall, poster: tallPoster, length: "0:12" },
        ...items.slice(1),
      ]}
      at={0}
      now="paused"
      {still}
      onshare={() => {}}
    />
  </Stage>
</Story>
<Story asChild name="Banner, a picture" tags={["display"]}>
  <Stage column><Banner label="Pixel Fern's banner">{#snippet picture()}<Scene tone="dusk" />{/snippet}</Banner></Stage>
</Story>
<Story asChild name="SongChip, rest">
  <Stage><SongChip song="Lily Pads" artist="The Moss Band" ontoggle={() => {}} /></Stage>
</Story>
<Story asChild name="SongChip, playing">
  <Stage><SongChip song="Lily Pads" artist="The Moss Band" now="playing" ontoggle={() => {}} /></Stage>
</Story>
<Story asChild name="SongChip, starting">
  <Stage><SongChip song="Lily Pads" artist="The Moss Band" now="starting" /></Stage>
</Story>
<Story asChild name="SongChip, can't play here">
  <Stage><SongChip song="Lily Pads" artist="The Moss Band" now="cantPlay" /></Stage>
</Story>

<Story asChild name="ClipPlayer, ready"><Stage><ClipPlayer {wide} label="Moss Runner" now="ready" /></Stage></Story>
<Story asChild name="ClipPlayer, next clip" tags={["display"]}>
  <Stage><ClipPlayer {wide} label="Moss Runner" active={false} preload="auto" sound={false} /></Stage>
</Story>
<Story asChild name="ClipPlayer, active loop" tags={["display"]}>
  <Stage><ClipPlayer {wide} label="Moss Runner" active loop sound={false} /></Stage>
</Story>
<Story asChild name="ClipPlayer, custom failure" tags={["display"]}>
  <Stage>
    <ClipPlayer label="Moss Runner" now="failed" sound={false}>
      {#snippet failed()}<Scene tone="coral" label="Clip failed" />{/snippet}
    </ClipPlayer>
  </Stage>
</Story>
<Story asChild name="MediaStrip, picture and video marks"><Stage column><MediaStrip {items} {still} /></Stage></Story>
<Story asChild name="MediaViewer, keyboard and gamepad">
  <Stage><MediaViewer open {items} at={2} {still} /></Stage>
</Story>

<style>
  .upright {
    aspect-ratio: 9 / 16;
    width: min(100%, 45vh);
  }
  .wide {
    aspect-ratio: 16 / 9;
    width: min(100%, 140vh);
  }
</style>
