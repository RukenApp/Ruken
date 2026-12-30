<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { StreamViewer } from "../features/creators/creators.browser.ts";
  import FeedStage from "./FeedStage.svelte";

  const { Story } = defineMeta({ title: "Creators/Watch a stream" });
  const noop = () => {};
  const viewer = {
    id: "c00000000000000000000001",
    creator: "Rosa",
    photo: null,
    game: "Moss Runner",
    maker: "Pixel",
    following: false,
    onfollow: noop,
    onplay: noop,
    onclose: noop,
    onreport: noop,
    frame: "/studio/creator/streams/fake/player?place=twitch&name=rosa",
    channel: "/studio/creator/streams/fake/channel?place=twitch&name=rosa",
  };
</script>

<Story asChild name="Watch here"><StreamViewer {...viewer} /></Story>
<Story asChild name="Ended"><StreamViewer {...viewer} sample="ended" /></Story>
<Story asChild name="Down"><StreamViewer {...viewer} sample="down" /></Story>
<Story asChild name="Live card"><FeedStage fan="Rosa" stream="twitch" /></Story>
<Story asChild name="Shared after ending"><FeedStage fan="Rosa" stream="ended" /></Story>
<Story asChild name="Kick"><FeedStage fan="Rosa" stream="kick" /></Story>
<Story asChild name="Player off"><FeedStage fan="Rosa" stream="external" /></Story>
