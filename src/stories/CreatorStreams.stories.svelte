<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import RoomTop from "../features/shell/RoomTop.svelte";
  import { StreamsPage } from "../features/creators/creators.browser.ts";

  const { Story } = defineMeta({ title: "Creator studio/Link a stream" });
  const empty = { twitch: null, kick: null };
  const one = { ...empty, twitch: { name: "rosaplays", gone: false } };
  const both = { ...one, kick: { name: "mossrunner".repeat(10), gone: false } };
  const page = { channels: empty, adult: true, visit: () => undefined };
</script>

<Story asChild name="link"><RoomTop href="/studio/creator" label="Creator studio" say="Back to the Creator studio" /><StreamsPage {...page} /></Story>
<Story asChild name="keyboard"><StreamsPage {...page} sample={{ focus: "twitch" }} /></Story>
<Story asChild name="waiting"><StreamsPage {...page} sample={{ waiting: "twitch" }} /></Story>
<Story asChild name="linked"><StreamsPage {...page} channels={one} answer={{ place: "twitch", result: "linked" }} /></Story>
<Story asChild name="both"><StreamsPage {...page} channels={both} /></Story>
<Story asChild name="stopped"><StreamsPage {...page} channels={one} stopped /></Story>
<Story asChild name="gone"><StreamsPage {...page} channels={{ ...empty, kick: { name: "leo", gone: true } }} /></Story>
<Story asChild name="under 18"><StreamsPage {...page} adult={false} /></Story>
<Story asChild name="under 18 with streams off"><StreamsPage {...page} adult={false} stopped /></Story>
<Story asChild name="taken or retained"><StreamsPage {...page} answer={{ place: "twitch", result: "kept" }} /></Story>
<Story asChild name="refused"><StreamsPage {...page} answer={{ place: "kick", result: "said-no" }} /></Story>
<Story asChild name="expired"><StreamsPage {...page} answer={{ place: "kick", result: "stale" }} /></Story>
<Story asChild name="place down"><StreamsPage {...page} answer={{ place: "twitch", result: "down" }} /></Story>
<Story asChild name="connection lost"><StreamsPage {...page} answer={{ place: "twitch", result: "failed" }} /></Story>
<Story asChild name="confirm unlink"><StreamsPage {...page} channels={one} sample={{ confirm: "twitch" }} /></Story>
<Story asChild name="unlink failed"><StreamsPage {...page} channels={one} sample={{ confirm: "twitch", unlinkFailed: true }} /></Story>
