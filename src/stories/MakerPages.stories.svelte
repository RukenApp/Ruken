<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import Close from "../features/pages/Close.svelte";
  import PublicFrame from "../features/pages/frame/PublicFrame.svelte";
  import Idea from "../features/pages/Idea.svelte";
  import ForMakers from "../features/pages/makerpages/ForMakers.svelte";
  import HowWeChoose from "../features/pages/makerpages/HowWeChoose.svelte";
  import { sentBackNotes } from "../features/pages/makerpages/notes.ts";
  import PageTop from "../features/pages/PageTop.svelte";
  import PlayNote from "../features/pages/PlayNote.svelte";
  import Steps from "../features/pages/Steps.svelte";
  import Ticks from "../features/pages/Ticks.svelte";
  import Stage from "./Stage.svelte";

  // The two pages stand in their frame, as on Ruken: today, with a person looking first, and later, once the AI does.
  const { Story } = defineMeta({ title: "Pages/Choose and makers" });
  const notes = sentBackNotes("Your game");
  const ways = [{ label: "See the games", href: "/feed" }, { label: "Read the maker guide", href: "/help/get-your-game-on-ruken" }] as const;
</script>

<Story asChild name="HowWeChoose, today"><main><PublicFrame path="/how-we-choose" signedIn={false}><HowWeChoose {notes} aiFirst={false} /></PublicFrame></main></Story>
<Story asChild name="HowWeChoose, later"><main><PublicFrame path="/how-we-choose" signedIn={false}><HowWeChoose {notes} aiFirst /></PublicFrame></main></Story>
<Story asChild name="ForMakers, today"><main><PublicFrame path="/for-makers" signedIn={false}><ForMakers {notes} aiFirst={false} /></PublicFrame></main></Story>
<Story asChild name="ForMakers, later"><main><PublicFrame path="/for-makers" signedIn={false}><ForMakers {notes} aiFirst /></PublicFrame></main></Story>
<Story asChild name="ForMakers, signed in"><main><PublicFrame path="/for-makers" signedIn><ForMakers {notes} /></PublicFrame></main></Story>

<Story asChild name="PageTop"><Stage><PageTop title="Your game, next to good ones." line="Ruken is picky." {ways} /></Stage></Story>
<Story asChild name="PageTop, words only" tags={["display"]}><Stage><PageTop title="What is Ruken?" line="A place to find quick, fun games." /></Stage></Story>
<Story asChild name="Idea"><Stage><Idea title="It's still your game." line="A few words under it." text="You can take it off Ruken any time." way={ways[1]} /></Stage></Story>
<Story asChild name="Steps" tags={["display"]}><Stage><Steps steps={[{ title: "Add your game", detail: "Open Studio." }, { title: "Wait to hear", detail: "Studio shows the next decision day." }]} /></Stage></Story>
<Story asChild name="Ticks" tags={["display"]}><Stage><Ticks lines={["It works with a gamepad.", "The age on it is right."]} /></Stage></Story>
<Story asChild name="PlayNote" tags={["display"]}><Stage><PlayNote title="A note makers get" text={notes.not_good_enough} example="Start with the first jump." line="The underlined part is an example." /></Stage></Story>
<Story asChild name="Close"><Stage><Close title="Made a game?" {ways} /></Stage></Story>
