<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { MakerPageScreen, type MakerPage } from "../features/profiles/profiles.browser.ts";
  import Toast from "../lib/ui/Toast.svelte";
  import { words as copy } from "../lib/words/actions/en.ts";
  import PageColours from "../lib/ui/PageColours.svelte";
  import look from "./wada-2.json";
  import photo from "./clips/ladder/maker-photo.jpg";
  import poster from "./clips/ladder/tall/poster.jpg";
  import shot from "../../tests/support/sample-game/0.jpg";

  const { Story } = defineMeta({ title: "Profiles/MakerPage" });
  const details = {
    photo, oneLine: "Small games for short breaks.",
    links: [{ id: "web", title: "My website", gameOn: null }, { id: "steam", title: "Star Quest", gameOn: "Steam" }],
    social: [{ id: "tube", title: "YouTube", site: "youtube" as const }, { id: "chat", title: "Discord", site: "discord" as const }],
  };
  const profile: MakerPage = {
    state: "ready", name: "Pixel Fern", handle: "pixelfern", own: false, signedIn: true, look: null, details,
    games: [{ name: "Orbit Hop", slug: "orbit-hop", poster }, { name: "Mossy Maze", slug: "mossy-maze", poster: shot }],
  };
</script>
<Story asChild name="links top"><PageColours look={null}><MakerPageScreen {profile} /></PageColours></Story>
<Story asChild name="games top"><MakerPageScreen profile={{ ...profile, details: { ...details, links: [], social: [] } }} /></Story>
<Story asChild name="PageColours Wada"><PageColours {look}><MakerPageScreen profile={{ ...profile, look }} /></PageColours></Story>
<Story asChild name="own page"><MakerPageScreen profile={{ ...profile, own: true }} /></Story>
<Story asChild name="pmenu open"><MakerPageScreen {profile} initial="menu" /></Story>
<Story asChild name="report rest"><MakerPageScreen {profile} initial="report" phase="rest" /></Story>
<Story asChild name="report filled"><MakerPageScreen {profile} initial="report" phase="rest" existing={{ reason: "other", note: "Their links go to a fake shop." }} /></Story>
<Story asChild name="report saved"><MakerPageScreen {profile} initial="report" phase="thanks" /></Story>
<Story asChild name="report failed"><MakerPageScreen {profile} initial="report" phase="failed" existing={{ reason: "scam", note: null }} /></Story>
<Story asChild name="under 18"><MakerPageScreen profile={{ ...profile, details: null }} /></Story>
<Story asChild name="one game"><MakerPageScreen profile={{ ...profile, details: null, games: profile.games.slice(0, 1) }} /></Story>
<Story asChild name="pgone missing"><MakerPageScreen profile={{ state: "gone" }} /></Story>
<Story asChild name="Maker follow"><MakerPageScreen {profile} /></Story>
<Story asChild name="Maker follow failed">
  <MakerPageScreen {profile}>
    {#snippet feedback()}<Toast stays kind="failed" message={copy.failed} />{/snippet}
  </MakerPageScreen>
</Story>
<Story asChild name="Maker follow undo">
  <MakerPageScreen {profile}>
    {#snippet feedback()}<Toast stays kind="undo" message={copy.unfollowed("Pixel Fern Studio")} />{/snippet}
  </MakerPageScreen>
</Story>
<Story asChild name="Maker following Wada"><PageColours {look}><MakerPageScreen profile={{ ...profile, look }} following /></PageColours></Story>
