<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { KitPage, type KitSetUp } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Studio/Kit" });
  const game = { slug: "moss-runner", name: "Moss Runner" };
  const kit: KitSetUp = { reports: { achievements: 12, signals: 3 }, extras: 2, closed: null, codes: { earn: "coin-keeper", buy: "frog-island", event: "level-3-done", stat: "best-time" } };
  // The longest code there is.
  const long = "a-very-long-code-with-forty-letters-here";
</script>

<Story asChild name="ready"><KitPage {...game} {kit} /></Story>
<Story asChild name="nothing set up yet"><KitPage {...game} kit={{ reports: { achievements: 0, signals: 0 }, extras: 0, closed: null, codes: {} }} /></Story>
<Story asChild name="in production now"><KitPage {...game} kit={{ reports: null, extras: 2, closed: "notOpen", codes: { buy: "frog-island" } }} shows="card" /></Story>
<Story asChild name="from the Achievements room"><KitPage {...game} {kit} awards /></Story>
<Story asChild name="guide for the buy card, long"><KitPage {...game} kit={{ ...kit, closed: "gameOff", codes: { buy: long } }} shows="card" /></Story>
<Story asChild name="guide for events"><KitPage {...game} {kit} shows="events" /></Story>
<Story asChild name="guide for pause and sound"><KitPage {...game} {kit} shows="pause" /></Story>
<Story asChild name="failed"><KitPage {...game} kit={null} /></Story>
