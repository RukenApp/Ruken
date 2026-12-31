<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { ClipInfo } from "../features/feed/feed.browser.ts";
  import ActionRail from "../lib/ui/ActionRail.svelte";
  import IconButton from "../lib/ui/IconButton.svelte";
  import FeedActionsStage from "./FeedActionsStage.svelte";
  import FeedStage from "./FeedStage.svelte";
  import QRBox from "../lib/ui/QRBox.svelte";
  import Tabs from "../lib/ui/Tabs.svelte";
  import TopRow from "../lib/ui/TopRow.svelte";
  import ClipPlayer from "../lib/ui/ClipPlayer.svelte";
  import Stage from "./Stage.svelte";
  import wide from "./clips/wide.mp4";
  const { Story } = defineMeta({ title: "Clips/Feed" });
  const link = "https://example.org/g/orbit";
  const tabs = ["Fresh", "Followed", "Your turn"].map(label => ({ value: label, label }));
</script>

<Story asChild name="Fan clip"><FeedStage fan="Rosa" /></Story>
<Story asChild name="Long fan clip">
  <FeedStage
    fan="A very long creator name that still leaves room to follow"
    name="The longest journey to the far side of the moon"
  />
</Story>
<Story asChild name="ClipInfo">
  <Stage clip>
    <ClipInfo
      item={{
        slug: "orbit",
        name: "Orbit",
        playtestBadge: true,
        oneLine: "Hop from moon to moon.",
        maker: { name: "Pixel", handle: "pixel", listed: true, mine: false, following: false, photo: null },
      }}
      press={() => {}}
    />
  </Stage>
</Story>

<Story asChild name="ActionRail with sound">
  <Stage clip>
    <ActionRail counts={{ like: "1.2k", save: "318", repost: "96", share: "Share" }}>
      {#snippet sound()}<IconButton icon="muted" overClip label="Sound" />{/snippet}
    </ActionRail>
  </Stage>
</Story>
<Story asChild name="TopRow with feed Tabs">
  <Stage clip>
    <TopRow overClip>{#snippet center()}<Tabs {tabs} value="Fresh" label="Feed" overClip />{/snippet}</TopRow>
  </Stage>
</Story>

<Story asChild name="QRBox game link" tags={["display"]}><Stage clip><QRBox name="Orbit" {link} /></Stage></Story>
<Story asChild name="ClipPlayer without tap to pause" tags={["display"]}>
  <Stage clip><ClipPlayer {wide} label="Orbit" tapToPause={false} loop sound={false} /></Stage>
</Story>

<Story asChild name="Fresh playing"><FeedStage /></Story>
<Story asChild name="Playing now"><FeedStage name="Moss Runner" playing={310} /></Story>
<Story asChild name="Playing now beside a long name">
  <FeedStage name="The Extraordinary Adventures of Captain Marmalade" playing={990} />
</Story>
<Story asChild name="Playing now in thousands, with the playtest mark">
  <FeedStage name="Moss Runner" playing={12300} playtestBadge />
</Story>
<Story asChild name="Sound pulse"><FeedStage cue /></Story>
<Story asChild name="Clip failed"><FeedStage failed /></Story>
<Story asChild name="FeedEnd"><FeedStage end /></Story>
<Story asChild name="Followed signed out"><FeedStage tab="followed" /></Story>
<Story asChild name="Your turn signed out"><FeedStage tab="your-turn" /></Story>
<Story asChild name="ShareCard signed out"><FeedStage card="share" /></Story>
<Story asChild name="More ways"><FeedStage card="ways" /></Story>
<Story asChild name="QR"><FeedStage card="qr" /></Story>
<Story asChild name="SignInAskCard"><FeedStage card="ask" /></Story>
<Story asChild name="FeedScreen Followed"><FeedActionsStage view="followed" /></Story>
<Story asChild name="FeedScreen Followed empty"><FeedActionsStage view="empty" /></Story>
<Story asChild name="FeedScreen Followed end"><FeedActionsStage view="end" /></Story>
<Story asChild name="FeedScreen Followed signed out"><FeedActionsStage view="out" /></Story>
<Story asChild name="FeedScreen Followed unfollowed"><FeedActionsStage view="unfollowed" /></Story>
<Story asChild name="FeedScreen Wishlist"><FeedActionsStage view="soon" /></Story>
<Story asChild name="FeedScreen Wishlist saved"><FeedActionsStage view="wished" /></Story>
<Story asChild name="FeedScreen rail on"><FeedActionsStage view="tapped" /></Story>
<Story asChild name="FeedScreen rail failed"><FeedActionsStage view="nosave" /></Story>
<Story asChild name="FeedScreen TasteCard"><FeedActionsStage view="taste" /></Story>
<Story asChild name="FeedScreen TasteCard less"><FeedActionsStage view="less" /></Story>
<Story asChild name="FeedScreen TasteCard report"><FeedActionsStage view="report" /></Story>
<Story asChild name="FeedScreen TasteCard reported"><FeedActionsStage view="thanks" /></Story>
<Story asChild name="FeedScreen Inbox dot"><FeedActionsStage view="inbox" /></Story>
<Story asChild name="FeedScreen Your turn dot"><FeedActionsStage view="dot" /></Story>
<Story asChild name="FeedScreen Your turn"><FeedActionsStage view="turn" /></Story>
<Story asChild name="FeedScreen Your turn empty"><FeedActionsStage view="turn-empty" /></Story>
<Story asChild name="FeedScreen Your turn signed out"><FeedActionsStage view="turn-out" /></Story>
<Story asChild name="FeedScreen Your turn Remove busy"><FeedActionsStage view="turn-removing" /></Story>
<Story asChild name="FeedScreen Your turn Remove failed"><FeedActionsStage view="turn-failed" /></Story>
<Story asChild name="FeedScreen Your turn removed"><FeedActionsStage view="turn-removed" /></Story>
<Story asChild name="FeedScreen TasteCard Your turn"><FeedActionsStage view="turn-taste" /></Story>
