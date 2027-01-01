<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { PageEditor, PageRoom, LinkRooms, type EditorPage } from "../features/profiles/profiles.browser.ts";
  import { pickProfileWords } from "../lib/words/profiles/index.ts";
  import themes from "./wada-editor.json";
  import photo from "./clips/ladder/maker-photo.jpg";

  const { Story } = defineMeta({ title: "Profiles/PageEditor" });
  const profile: EditorPage = {
    maker: true,
    makes: true,
    sections: ["links", "activity", "reposts", "reviews", "games"],
    checks: { photo: null, banner: null },
    hid: { name: null, line: null },
    banner: photo,
    handle: "pixelfern",
    name: "Pixel Fern",
    oneLine: "Small games for short breaks.",
    themeId: 2,
    look: themes.find(({ id }) => id === 2)?.look ?? null,
    photo,
    views: 127,
    listed: true,
    takenDown: null,
    links: [
      { id: "web", title: "My website", url: "https://example.org/", kind: "link", hidden: false, check: null },
      {
        id: "star",
        title: "Star Quest",
        url: "https://store.steampowered.com/app/1",
        kind: "game_elsewhere",
        hidden: true,
        check: null,
      },
      {
        id: "videos",
        title: "Videos",
        url: "https://youtube.com/@pixelfern",
        kind: "social",
        hidden: false,
        check: null,
      },
    ],
  };
  const { makerPage } = pickProfileWords();
  const held = { ...profile, checks: { photo: { state: "held" }, banner: { state: "held" } } } satisfies EditorPage;
  const hidden = {
    ...profile,
    name: "Player 4821",
    oneLine: "",
    hid: { name: "waits", line: "down" },
  } satisfies EditorPage;
  const refused = {
    ...profile,
    checks: { photo: { state: "refused", reason: "other" }, banner: { state: "refused", reason: "copied" } },
  } satisfies EditorPage;
</script>

<Story asChild name="rest"><PageEditor {profile} /></Story>
<Story asChild name="a studio's page"><PageEditor profile={{ ...profile, studio: true }} /></Story>
<Story asChild name="a studio's name"><PageRoom profile={{ ...profile, studio: true }} room="name" /></Story>
<Story asChild name="taken down"><PageEditor profile={{ ...profile, listed: false }} /></Story>
<Story asChild name="taken down by Ruken">
  <PageEditor profile={{ ...profile, listed: false, takenDown: "scam" }} />
</Story>
<Story asChild name="pictures being checked"><PageEditor profile={held} /></Story>
<Story asChild name="pictures refused"><PageEditor profile={refused} /></Story>
<Story asChild name="name and line hidden"><PageEditor profile={hidden} /></Story>
<Story asChild name="name hidden"><PageRoom profile={hidden} room="name" /></Story>
<Story asChild name="line taken down"><PageRoom profile={hidden} room="about" /></Story>
<Story asChild name="photo being checked"><PageRoom profile={held} room="photo" /></Story>
<Story asChild name="photo refused"><PageRoom profile={refused} room="photo" /></Story>
<Story asChild name="photo refused, no old one"><PageRoom profile={{ ...refused, photo: null }} room="photo" /></Story>
<Story asChild name="banner being checked"><PageRoom profile={held} room="banner" /></Story>
<Story asChild name="banner refused"><PageRoom profile={refused} room="banner" /></Story>
<Story asChild name="address"><PageRoom {profile} room="address" /></Story>
<Story asChild name="address, with a fan link"><PageRoom {profile} room="address" fans /></Story>
<Story asChild name="address taken">
  <PageRoom
    {profile}
    room="address"
    initial={{ problem: makerPage.taken, suggestions: ["pixelfern1", "pixelfern2", "pixelfern3"] }}
  />
</Story>
<Story asChild name="name"><PageRoom {profile} room="name" /></Story>
<Story asChild name="about"><PageRoom {profile} room="about" /></Story>
<Story asChild name="photo CropBox"><PageRoom {profile} room="photo" /></Story>
<Story asChild name="colours Wada">
  <PageRoom {profile} room="colours" {themes} game={{ slug: "star-quest", name: "Star Quest", poster: photo }} />
</Story>
<Story asChild name="links"><LinkRooms links={profile.links} /></Story>
<Story asChild name="links being checked and refused">
  <LinkRooms
    links={[
      { ...profile.links[0]!, check: { state: "held" } },
      { ...profile.links[1]!, check: { state: "refused", reason: "unsafe" } },
      profile.links[2]!,
    ]}
  />
</Story>
<Story asChild name="add link"><LinkRooms link={null} /></Story>
<Story asChild name="add link where"><LinkRooms link={profile.links[0]} where /></Story>
<Story asChild name="unknown icon">
  <LinkRooms
    link={{ ...profile.links[2]!, url: "https://example.org/" }}
    where
    initial={{ problem: makerPage.unknown }}
  />
</Story>
<Story asChild name="take down confirmation"><PageRoom {profile} room="take-down" /></Story>
<Story asChild name="banner rest"><PageRoom profile={{ ...profile, banner: null }} room="banner" /></Story>
<Story asChild name="banner crop"><PageRoom {profile} room="banner" /></Story>
<Story asChild name="banner busy"><PageRoom {profile} room="banner" shown="busy" /></Story>
<Story asChild name="banner failed">
  <PageRoom {profile} room="banner" initial={{ problem: makerPage.photoBad }} />
</Story>
<Story asChild name="banner saved"><PageRoom {profile} room="banner" shown="saved" /></Story>
<Story asChild name="sections"><PageRoom {profile} room="sections" /></Story>
<Story asChild name="sections hidden">
  <PageRoom profile={{ ...profile, sections: ["links", "reviews", "games"] }} room="sections" />
</Story>
