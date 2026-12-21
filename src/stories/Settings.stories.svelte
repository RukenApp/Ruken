<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { settingsScreen, linkComputerPage, type Settings } from "../features/accounts/accounts.browser.ts";
  import { FriendsSee as friendsSeeScreen } from "../features/people/people.browser.ts";
  import { VideoQuality } from "../features/you/you.browser.ts";
  import { pickPeopleWords } from "../lib/words/people/index.ts";
  import { pickMakerWords } from "../lib/words/maker/index.ts";
  import { words } from "../lib/words/en.ts";
  import AppShell from "../lib/ui/AppShell.svelte";
  const { Story } = defineMeta({ title: "Accounts/Settings" });
  const SettingsScreen = (await settingsScreen()).default;
  const LinkComputerPage = (await linkComputerPage()).default;
  const FriendsSee = await friendsSeeScreen();
  const values = { playing: true, played: true, earned: true };
  const { video, list, friendsSee } = pickPeopleWords();
  const { studio } = pickMakerWords();
  const visit = () => undefined;
  const date = new Date("2026-12-19T15:30:00Z");
  const settings: Settings = {
    name: "Pixel Fern", handle: "pixelfern", ending: "0142", count: 3, maker: true,
    teen: true, learning: false, parent: "none", date, deleting: false,
    consent: { errors: true, analytics: false }, country: "US",
    devices: {
      sessions: [
        { id: "1", current: true, device: "phone", place: "", when: date },
        { id: "2", current: false, device: "computer", place: "Texas", when: date },
        { id: "3", current: false, device: "tablet", place: "Texas", when: date },
      ],
      computers: [{ id: "desk", name: "Studio laptop", lastUsedAt: date }],
    },
  };
  const ask = { name: "Studio laptop", code: "ABCD-EFGH", seconds: 14, from: "Lisbon, Portugal", warning: null };
</script>

<Story asChild name="settings"><AppShell><SettingsScreen {visit} {settings} peopleLabel={list.title} peopleValue={list.count(4)} games={3} gamesLabel={studio.mine} friendsLabel={friendsSee.title} videoLabel={video.title} videoValue={video.auto} /></AppShell></Story>
<Story asChild name="settings deleting"><AppShell><SettingsScreen {visit} settings={{...settings, deleting: true}} /></AppShell></Story>
<Story asChild name="settings kept"><AppShell><SettingsScreen {visit} {settings} gamesLabel={studio.add} kept /></AppShell></Story>
<Story asChild name="sname"><AppShell><SettingsScreen {visit} {settings} section="name" /></AppShell></Story>
<Story asChild name="sphone sppw"><AppShell><SettingsScreen {visit} {settings} section="phone" /></AppShell></Story>
<Story asChild name="sphone"><AppShell><SettingsScreen {visit} {settings} section="phone" sample="phone" /></AppShell></Story>
<Story asChild name="scode"><AppShell><SettingsScreen {visit} {settings} section="phone" sample="confirm" /></AppShell></Story>
<Story asChild name="spass"><AppShell><SettingsScreen {visit} {settings} section="password" /></AppShell></Story>
<Story asChild name="sdev"><AppShell><SettingsScreen {visit} {settings} section="devices" /></AppShell></Story>
<Story asChild name="slang"><AppShell><SettingsScreen {visit} {settings} section="language" /></AppShell></Story>
<Story asChild name="scook"><AppShell><SettingsScreen {visit} {settings} section="cookies" /></AppShell></Story>
<Story asChild name="sdel"><AppShell><SettingsScreen {visit} {settings} section="delete" /></AppShell></Story>
<Story asChild name="feedme teen"><AppShell><SettingsScreen {visit} {settings} section="feed" /></AppShell></Story>
<Story asChild name="feedme paskc"><AppShell><SettingsScreen {visit} {settings} section="feed" sample="ask" /></AppShell></Story>
<Story asChild name="feedme pasked"><AppShell><SettingsScreen {visit} settings={{...settings, parent:"waiting"}} section="feed" /></AppShell></Story>
<Story asChild name="feedme pyes"><AppShell><SettingsScreen {visit} settings={{...settings, parent:"yes"}} section="feed" /></AppShell></Story>
<Story asChild name="feedme pnope"><AppShell><SettingsScreen {visit} settings={{...settings, parent:"no"}} section="feed" /></AppShell></Story>
<Story asChild name="LinkComputerPage"><AppShell><LinkComputerPage {ask} /></AppShell></Story>
<Story asChild name="LinkComputerPage warning"><AppShell><LinkComputerPage ask={{...ask, warning: words.linkComputer.warning("Texas, US")}} /></AppShell></Story>
<Story asChild name="LinkComputerPage manual"><AppShell><LinkComputerPage ask={null} /></AppShell></Story>
<Story asChild name="LinkComputerPage approved"><AppShell><LinkComputerPage {ask} result="yes" /></AppShell></Story>
<Story asChild name="LinkComputerPage refused"><AppShell><LinkComputerPage {ask} result="no" /></AppShell></Story>
<Story asChild name="LinkComputerPage wrong"><AppShell><LinkComputerPage ask={null} result="wrong" /></AppShell></Story>
<Story asChild name="LinkComputerPage too many computers"><AppShell><LinkComputerPage {ask} result="too_many_computers" /></AppShell></Story>
<Story asChild name="svid"><AppShell><VideoQuality sample="auto" onback={visit} onclose={visit} /></AppShell></Story>
<Story asChild name="svid vsave"><AppShell><VideoQuality sample="save" onback={visit} onclose={visit} /></AppShell></Story>
<Story asChild name="svid vbest"><AppShell><VideoQuality sample="best" onback={visit} onclose={visit} /></AppShell></Story>
<Story asChild name="sfriends rest"><AppShell><FriendsSee {values} initial="rest" onback={visit} onclose={visit} onlanguage={visit} /></AppShell></Story>
<Story asChild name="sfriends saving"><AppShell><FriendsSee values={{ ...values, playing: false }} initial="saving" onback={visit} onclose={visit} onlanguage={visit} /></AppShell></Story>
<Story asChild name="sfriends failed"><AppShell><FriendsSee {values} initial="failed" onback={visit} onclose={visit} onlanguage={visit} /></AppShell></Story>
