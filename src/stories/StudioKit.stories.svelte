<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { KitPage, type KitSetUp, type MySignal } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Studio/Kit" });
  const game = { slug: "moss-runner", name: "Moss Runner" };
  const boss: MySignal = {
    id: "boss",
    kind: "event",
    code: "boss-beaten",
    name: "Boss beaten",
    lowerIsBetter: false,
    stopped: false,
  };
  const signals: MySignal[] = [
    boss,
    { ...boss, id: "coins", kind: "stat", code: "most-coins", name: "Most coins" },
    { ...boss, id: "time", kind: "stat", code: "best-time", name: "Best time", lowerIsBetter: true, stopped: true },
  ];
  const kit: KitSetUp = {
    achievements: 12,
    signals,
    extras: 2,
    closed: null,
    codes: { earn: "moon-jump", buy: "moss-pass", event: "boss-beaten", stat: "most-coins" },
  };
  // The longest code there is.
  const long = "a-very-long-code-with-forty-letters-here";
</script>

<Story asChild name="ready"><KitPage {...game} {kit} /></Story>
<Story asChild name="nothing set up yet">
  <KitPage {...game} kit={{ ...kit, achievements: 0, signals: [], extras: 0, codes: {} }} shows="card" />
</Story>
<Story asChild name="in production now">
  <KitPage
    {...game}
    kit={{ ...kit, achievements: null, signals: null, closed: "notOpen", codes: { buy: "moss-pass" } }}
    shows="card"
  />
</Story>
<Story asChild name="from the Achievements room"><KitPage {...game} {kit} awards /></Story>
<Story asChild name="guide for the buy card, long">
  <KitPage {...game} kit={{ ...kit, closed: "gameOff", codes: { buy: long } }} shows="card" />
</Story>
<Story asChild name="guide for events"><KitPage {...game} {kit} shows="events" /></Story>
<Story asChild name="no stats or events yet">
  <KitPage {...game} kit={{ ...kit, signals: [], codes: {} }} shows="events" />
</Story>
<Story asChild name="adding a stat or event"><KitPage {...game} {kit} shows="events" ask="add" /></Story>
<Story asChild name="stopping one"><KitPage {...game} {kit} shows="events" ask="stop" /></Story>
<Story asChild name="long, 20 stats and events">
  <KitPage
    {...game}
    kit={{
      ...kit,
      signals: Array.from({ length: 20 }, (_, i) => ({
        ...boss,
        id: "one" + i,
        code: long.slice(0, 37) + "-" + (i + 10),
        name: "Finished the seventeenth level all alone",
        stopped: i % 4 === 3,
      })),
    }}
    shows="events"
  />
</Story>
<Story asChild name="guide for pause and sound"><KitPage {...game} {kit} shows="pause" /></Story>
<Story asChild name="failed"><KitPage {...game} kit={null} /></Story>
