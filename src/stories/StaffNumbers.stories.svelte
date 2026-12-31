<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { Numbers, type NumbersView } from "../features/staff/staff.browser.ts";
  const { Story } = defineMeta({ title: "Staff/Numbers" });
  const week = (from: string, joined: number, players: number, plays: number) => ({ from, joined, players, plays });
  const view: NumbersView = {
    players: { day: 212, week: 1_048, month: 3_406, monthBefore: 2_190 },
    joined: { week: 380, month: 1_204, monthBefore: 866, all: 5_127, waiting: 64 },
    back: [
      { days: 1, of: 2_911, came: 960 },
      { days: 7, of: 2_604, came: 494 },
      { days: 30, of: 1_730, came: 190 },
    ],
    minutes: 21.4,
    clips: { shown: 184_220, watched: 71_034, tapped: 12_890 },
    games: { live: 38, makers: 29, out: 7 },
    weeks: [
      week("2026-10-22", 120, 410, 1_100),
      week("2026-10-29", 164, 502, 1_320),
      week("2026-11-05", 190, 566, 1_604),
      week("2026-11-12", 212, 640, 1_811),
      week("2026-11-19", 240, 728, 2_040),
      week("2026-11-26", 278, 811, 2_377),
      week("2026-12-03", 306, 930, 2_790),
      week("2026-12-10", 380, 1_048, 3_214),
    ],
  };
  const none: NumbersView = {
    players: { day: 0, week: 0, month: 0, monthBefore: 0 },
    joined: { week: 0, month: 0, monthBefore: 0, all: 1, waiting: 0 },
    back: [1, 7, 30].map(days => ({ days, of: 0, came: 0 })),
    minutes: null,
    clips: { shown: 0, watched: 0, tapped: 0 },
    games: { live: 1, makers: 1, out: 1 },
    weeks: view.weeks.map(({ from }) => week(from, 0, 0, 0)),
  };
</script>

<Story asChild name="Numbers"><Numbers onback={() => {}} {view} /></Story>
<Story asChild name="Numbers first days"><Numbers onback={() => {}} view={none} /></Story>
