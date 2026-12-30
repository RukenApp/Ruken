<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import ActionRail from "../lib/ui/ActionRail.svelte";
  import Chips from "../lib/ui/Chips.svelte";
  import ChoiceList from "../lib/ui/ChoiceList.svelte";
  import CopyButton from "../lib/ui/CopyButton.svelte";
  import CountBadge from "../lib/ui/CountBadge.svelte";
  import Dot from "../lib/ui/Dot.svelte";
  import FollowButton from "../lib/ui/FollowButton.svelte";
  import IconButton from "../lib/ui/IconButton.svelte";
  import PlayButton from "../lib/ui/PlayButton.svelte";
  import Spinner from "../lib/ui/Spinner.svelte";
  import Stars from "../lib/ui/Stars.svelte";
  import StatePill from "../lib/ui/StatePill.svelte";
  import Switch from "../lib/ui/Switch.svelte";
  import SwitchList from "../lib/ui/SwitchList.svelte";
  import Tabs from "../lib/ui/Tabs.svelte";
  import TwoWays from "../lib/ui/TwoWays.svelte";
  import VerifiedTick from "../lib/ui/VerifiedTick.svelte";
  import Stage from "./Stage.svelte";

  // References: Game Pass (buttons, tabs), Reels (ActionRail), Linktree (small controls). Words are sample data.
  const { Story } = defineMeta({ title: "Controls/Small controls" });
  const two = [
    { value: "clips", label: "Clips" },
    { value: "games", label: "Games" },
  ];
  const five = ["All", "Games", "Clips", "Talk", "Reviews"].map(label => ({ value: label.toLowerCase(), label }));
  const chips = ["Puzzle", "Racing", "Cozy", "Scary"].map(label => ({ value: label.toLowerCase(), label }));
  const choices = [
    { value: "spam", title: "It's spam", line: "Ads or the same thing again and again" },
    { value: "mean", title: "It's mean", line: "Hurts or picks on someone" },
    { value: "else", title: "Something else" },
  ];
</script>

<Story asChild name="IconButton, rest">
  <Stage>
    <IconButton icon="back" label="Back" /><IconButton icon="close" label="Close" /><IconButton
      icon="search"
      label="Search"
    /><IconButton icon="share" label="Share" /><IconButton icon="more" label="More" /><IconButton
      icon="gear"
      label="Settings"
    />
  </Stage>
</Story>
<Story asChild name="IconButton, focus ring">
  <Stage><IconButton icon="share" label="Share" shown="focus" /></Stage>
</Story>
<Story asChild name="IconButton, on"><Stage><IconButton icon="sound" label="Sound" on /></Stage></Story>
<Story asChild name="IconButton, over a clip">
  <Stage clip><IconButton overClip icon="sound" label="Sound" /></Stage>
</Story>
<Story asChild name="PlayButton, play over a clip"><Stage clip><PlayButton overClip /></Stage></Story>
<Story asChild name="PlayButton, play solid"><Stage><PlayButton /></Stage></Story>
<Story asChild name="PlayButton, playtest"><Stage><PlayButton kind="playtest" /></Stage></Story>
<Story asChild name="PlayButton, start playtesting"><Stage><PlayButton kind="startPlaytesting" /></Stage></Story>
<Story asChild name="PlayButton, wishlist"><Stage><PlayButton kind="wishlist" /></Stage></Story>
<Story asChild name="PlayButton, on the wishlist"><Stage><PlayButton kind="wishlisted" /></Stage></Story>
<Story asChild name="PlayButton, busy"><Stage><PlayButton kind="wishlist" state="busy" /></Stage></Story>
<Story asChild name="PlayButton, failed"><Stage><PlayButton kind="wishlist" state="failed" /></Stage></Story>
<Story asChild name="FollowButton, follow"><Stage clip><FollowButton overClip /></Stage></Story>
<Story asChild name="FollowButton, following"><Stage><FollowButton following /></Stage></Story>
<Story asChild name="FollowButton, saving"><Stage><FollowButton state="saving" /></Stage></Story>
<Story asChild name="FollowButton, didn't save"><Stage><FollowButton state="failed" /></Stage></Story>
<Story asChild name="ActionRail, rest">
  <Stage clip><ActionRail counts={{ like: "12K", save: "840", repost: "96", share: "1.2K" }} /></Stage>
</Story>
<Story asChild name="ActionRail, some on">
  <Stage clip><ActionRail on={{ like: true, save: true }} counts={{ like: "12K", save: "841" }} /></Stage>
</Story>
<Story asChild name="ActionRail, didn't save">
  <Stage clip><ActionRail failed="like" counts={{ like: "12K" }} /></Stage>
</Story>
<Story asChild name="Tabs, two"><Stage><Tabs tabs={two} value="clips" label="Show" /></Stage></Story>
<Story asChild name="Tabs, five"><Stage><Tabs tabs={five} value="talk" label="Show" /></Stage></Story>
<Story asChild name="Tabs, over a clip">
  <Stage clip><Tabs overClip tabs={two} value="games" label="Show" /></Stage>
</Story>
<Story asChild name="Chips, one on"><Stage><Chips {chips} value={["cozy"]} label="Kind of game" /></Stage></Story>
<Story asChild name="Chips, many on">
  <Stage><Chips many {chips} value={["cozy", "puzzle"]} label="Kind of game" /></Stage>
</Story>
<Story asChild name="Chips, none on"><Stage><Chips many {chips} value={[]} label="Kind of game" /></Stage></Story>
<Story asChild name="ChoiceList, picked">
  <Stage><ChoiceList {choices} value="mean" label="What's wrong" /></Stage>
</Story>
<Story asChild name="ChoiceList, nothing picked">
  <Stage><ChoiceList {choices} value="" label="What's wrong" /></Stage>
</Story>
<Story asChild name="Switch, on">
  <Stage><Switch checked title="Mute them too" line="Their clips won't show for you" /></Stage>
</Story>
<Story asChild name="Switch, off"><Stage><Switch checked={false} title="Mute them too" /></Stage></Story>
<Story asChild name="Switch, saving" tags={["display"]}>
  <Stage><Switch checked title="Show my games" state="saving" /></Stage>
</Story>
<Story asChild name="Switch, didn't save">
  <Stage><Switch checked={false} title="Show my games" state="failed" /></Stage>
</Story>
<Story asChild name="SwitchList">
  <Stage>
    <SwitchList pairs>
      <Switch checked title="Playtest invites" line="A maker asks you to test a game" /><Switch
        checked={false}
        title="Answers from us"
      />
    </SwitchList>
  </Stage>
</Story>
<Story asChild name="Stars, read" tags={["display"]}><Stage><Stars value={4} /></Stage></Story>
<Story asChild name="Stars, none picked"><Stage><Stars pick value={0} label="Your stars" /></Stage></Story>
<Story asChild name="Stars, picked"><Stage><Stars pick value={3} label="Your stars" /></Stage></Story>
<Story asChild name="CopyButton, copy"><Stage><CopyButton text="https://ruken.io/@pixelfern" /></Stage></Story>
<Story asChild name="CopyButton, main"><Stage><CopyButton main text="https://ruken.io/@pixelfern" /></Stage></Story>
<Story asChild name="CopyButton, copied"><Stage><CopyButton text="https://ruken.io/@pixelfern" copied /></Stage></Story>
<Story asChild name="CountBadge" tags={["display"]}>
  <Stage><CountBadge count={4} /><CountBadge count={120} /></Stage>
</Story>
<Story asChild name="Dot, new and live" tags={["display"]}><Stage><Dot /><Dot kind="live" /></Stage></Story>
<Story asChild name="StatePill" tags={["display"]}>
  <Stage>
    <StatePill kind="live" word="Live" /><StatePill kind="waiting" word="Waiting for a check" /><StatePill
      kind="sentBack"
      word="Sent back"
    /><StatePill kind="notFinished" word="Not finished" /><StatePill kind="retired" word="Retired" /><StatePill
      kind="held"
      word="Held"
    /><StatePill kind="new" word="New" />
  </Stage>
</Story>
<Story asChild name="VerifiedTick, maker"><Stage><VerifiedTick onclick={() => {}} /></Stage></Story>
<Story asChild name="VerifiedTick, studio"><Stage><VerifiedTick kind="studio" onclick={() => {}} /></Stage></Story>
<Story asChild name="Spinner" tags={["display"]}><Stage><Spinner /></Stage></Story>
<Story asChild name="TwoWays">
  <Stage column>
    <TwoWays
      label="Phone or email"
      ways={[
        { value: "phone", label: "Phone" },
        { value: "email", label: "Email" },
      ]}
      value="phone"
    />
  </Stage>
</Story>
