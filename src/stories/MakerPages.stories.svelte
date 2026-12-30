<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import Close from "../features/pages/Close.svelte";
  import PublicFrame from "../features/pages/frame/PublicFrame.svelte";
  import Idea from "../features/pages/Idea.svelte";
  import ForMakers from "../features/pages/makerpages/ForMakers.svelte";
  import HowMakersArePaid from "../features/pages/makerpages/HowMakersArePaid.svelte";
  import HowWeChoose from "../features/pages/makerpages/HowWeChoose.svelte";
  import MoneySplit from "../features/pages/makerpages/MoneySplit.svelte";
  import { sentBackNotes } from "../features/pages/makerpages/notes.ts";
  import PageTop from "../features/pages/PageTop.svelte";
  import PlayNote from "../features/pages/PlayNote.svelte";
  import Questions from "../features/pages/Questions.svelte";
  import Steps from "../features/pages/Steps.svelte";
  import Ticks from "../features/pages/Ticks.svelte";
  import Stage from "./Stage.svelte";

  // The pages stand in their frame, as on Ruken: today, with a person looking first, and later, once the AI does.
  const { Story } = defineMeta({ title: "Pages/Choose and makers" });
  const notes = sentBackNotes("Your game");
  const ways = [
    { label: "See the games", href: "/feed" },
    { label: "Read the maker guide", href: "/help/get-your-game-on-ruken" },
  ] as const;
</script>

<Story asChild name="HowWeChoose, today">
  <main><PublicFrame path="/how-we-choose" signedIn={false}><HowWeChoose {notes} aiFirst={false} /></PublicFrame></main>
</Story>
<Story asChild name="HowWeChoose, later">
  <main><PublicFrame path="/how-we-choose" signedIn={false}><HowWeChoose {notes} aiFirst /></PublicFrame></main>
</Story>
<Story asChild name="ForMakers, today">
  <main><PublicFrame path="/for-makers" signedIn={false}><ForMakers {notes} aiFirst={false} /></PublicFrame></main>
</Story>
<Story asChild name="ForMakers, later">
  <main><PublicFrame path="/for-makers" signedIn={false}><ForMakers {notes} aiFirst /></PublicFrame></main>
</Story>
<Story asChild name="ForMakers, with fans">
  <main><PublicFrame path="/for-makers" signedIn={false}><ForMakers {notes} fans /></PublicFrame></main>
</Story>
<Story asChild name="ForMakers, signed in">
  <main><PublicFrame path="/for-makers" signedIn><ForMakers {notes} /></PublicFrame></main>
</Story>

<Story asChild name="HowMakersArePaid">
  <main><PublicFrame path="/how-makers-are-paid" signedIn={false}><HowMakersArePaid /></PublicFrame></main>
</Story>
<Story asChild name="HowMakersArePaid, signed in">
  <main><PublicFrame path="/how-makers-are-paid" signedIn><HowMakersArePaid /></PublicFrame></main>
</Story>

<Story asChild name="PageTop">
  <Stage><PageTop title="Your game, next to good ones." line="Ruken is picky." {ways} /></Stage>
</Story>
<Story asChild name="PageTop, words only" tags={["display"]}>
  <Stage><PageTop title="What is Ruken?" line="A place to find quick, fun games." /></Stage>
</Story>
<Story asChild name="Idea">
  <Stage>
    <Idea
      title="It's still your game."
      line="A few words under it."
      text="You can take it off Ruken any time."
      way={ways[1]}
    />
  </Stage>
</Story>
<Story asChild name="Steps" tags={["display"]}>
  <Stage>
    <Steps
      steps={[
        { title: "Add your game", detail: "Open Studio." },
        { title: "Wait to hear", detail: "Studio shows the next decision day." },
      ]}
    />
  </Stage>
</Story>
<Story asChild name="Ticks" tags={["display"]}>
  <Stage><Ticks lines={["It works with a gamepad.", "The age on it is right."]} /></Stage>
</Story>
<Story asChild name="PlayNote" tags={["display"]}>
  <Stage>
    <PlayNote
      title="A note makers get"
      text={notes.not_good_enough}
      example="Start with the first jump."
      line="The underlined part is an example."
    />
  </Stage>
</Story>
<Story asChild name="MoneySplit" tags={["display"]}>
  <Stage>
    <MoneySplit
      title="An example: $10 left after tax and payment fees"
      parts={[
        { label: "You, the maker", cents: 700 },
        { label: "Ruken", cents: 300 },
      ]}
    />
  </Stage>
</Story>
<Story asChild name="MoneySplit, a bar for each" tags={["display"]}>
  <Stage>
    <MoneySplit
      title="An example: they played for 10 hours"
      parts={[
        { label: "Game A, played 6 hours", cents: 300 },
        { label: "Game B, played 3 hours", cents: 150 },
        { label: "Game C, played 1 hour", cents: 50 },
      ]}
      apart
    />
  </Stage>
</Story>
<Story asChild name="Questions">
  <Stage>
    <Questions
      questions={[
        { ask: "Can I pay to be seen more?", answer: "No." },
        { ask: "Is there money in the pool now?", answer: "Not yet." },
      ]}
    />
  </Stage>
</Story>
<Story asChild name="Close"><Stage><Close title="Made a game?" {ways} /></Stage></Story>
<Story asChild name="Close, with a line">
  <Stage><Close title="It's all written down." line="No secret formula." {ways} /></Stage>
</Story>
