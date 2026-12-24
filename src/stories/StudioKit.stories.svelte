<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { KitPage, type KitSetUp } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Studio/Kit" });
  const game = { slug: "moss-runner", name: "Moss Runner" };
  const kit: KitSetUp = { achievements: 12, signals: null, extras: 2, closed: null, codes: { earn: "moon-jump", buy: "moss-pass" } };
  // The longest code there is.
  const long = "a-very-long-code-with-forty-letters-here";
</script>

<Story asChild name="ready"><KitPage {...game} {kit} /></Story>
<Story asChild name="nothing set up yet"><KitPage {...game} kit={{ ...kit, achievements: 0, extras: 0, codes: {} }} shows="card" /></Story>
<Story asChild name="in production now"><KitPage {...game} kit={{ ...kit, achievements: null, closed: "notOpen", codes: { buy: "moss-pass" } }} shows="card" /></Story>
<Story asChild name="from the Achievements room"><KitPage {...game} {kit} awards /></Story>
<Story asChild name="guide for the buy card, long"><KitPage {...game} kit={{ ...kit, closed: "gameOff", codes: { buy: long } }} shows="card" /></Story>
<!-- What N2b turns on. -->
<Story asChild name="guide for events"><KitPage {...game} kit={{ ...kit, signals: 3, codes: { event: "boss-beaten", stat: "most-coins" } }} shows="events" /></Story>
<Story asChild name="guide for pause and sound"><KitPage {...game} {kit} shows="pause" /></Story>
<Story asChild name="failed"><KitPage {...game} kit={null} /></Story>
