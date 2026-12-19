<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import upright from "./clips/ladder/tall/poster.jpg";
  import wide from "./clips/ladder/wide/poster.jpg";
  import { CheckList, MachineReport, FixList, AcceptedScreen, GameHome, GamePageRoom, UpdatePost, ClipsRoom, NumbersRoom,
    MakerDeal, QuestionScreen, StudioHome, YourGames } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Studio/Adding a game" });
  const visit = () => undefined;
  const maker = { name: "Pixel Fern", handle: "pixelfern" };
  const initial = { name: "Moss Runner", slug: "moss-runner", oneLine: "Jump, grab the coins, dodge the purple things.",
    kind: ["jumping", "cute"], playerModes: ["alone"], controls: ["gamepad", "touch"], playsOffline: true };
  const projects = [{ fullName: "pixelfern/moss-runner", defaultBranch: "main" }];
  const game = { ...initial, poster: wide, state: "live", everLive: true, sent: false, soon: null, parts: [], other: false };
  const answers = { ...initial, about: "Run through the mossy hills and collect every coin. Each level hides a frog who needs your help.",
    age: "age_12" as const, contentNote: "A few mild rude words", releasedAt: new Date("2027-01-30T18:00:00Z"),
    repoFullName: projects[0]!.fullName, languages: ["en", "es"], serverAreas: [], goodToKnow: [], clips: 3, pictures: 3, hosts: "", copied: true, missing: null };
  const post = { id: "wind", title: "The windy cliffs", body: "A new level high on the cliffs, with wind that pushes you around. Hold on to your hat!",
    pictureKey: null, waiting: true };
</script>

<Story asChild name="StudioHome signed out"><StudioHome {visit} count={null} /></Story>
<Story asChild name="StudioHome new member"><StudioHome {visit} count={0} /></Story>
<Story asChild name="StudioHome"><StudioHome {visit} count={3} name={maker.name} /></Story>
<Story asChild name="YourGames empty three steps"><YourGames {visit} {...maker} rows={[]} /></Story>
<Story asChild name="YourGames list"><YourGames {visit} {...maker} rows={[
  { name: initial.name, slug: initial.slug, mark: "live", next: null },
  { name: "Frog Inn", slug: "frog-inn", mark: "waiting", next: null },
  { name: "Night Lap", slug: "night-lap", mark: "draft", next: "about" },
]} /></Story>
<Story asChild name="q-maker"><YourGames {visit} {...maker} rows={[]} first /></Story>
<Story asChild name="MakerDeal"><MakerDeal slug={initial.slug} /></Story>
<Story asChild name="q-name"><QuestionScreen {visit} question="name" {initial} /></Story>
<Story asChild name="q-line"><QuestionScreen {visit} question="line" {initial} /></Story>
<Story asChild name="q-files"><QuestionScreen {visit} question="files" {initial} /></Story>
<Story asChild name="q-files connected"><QuestionScreen {visit} question="files" initial={{ ...initial, madeWith: "godot" }} {projects} /></Story>
<Story asChild name="q-clips"><QuestionScreen {visit} question="clips" initial={{ name: initial.name }} /></Story>
<Story asChild name="q-about"><QuestionScreen {visit} question="about" {initial} /></Story>
<Story asChild name="q-kind"><QuestionScreen {visit} question="kind" {initial} /></Story>
<Story asChild name="q-facts"><QuestionScreen {visit} question="facts" {initial} /></Story>
<Story asChild name="q-facts onechange"><QuestionScreen {visit} question="facts" initial={{ ...initial, draft: false }} onechange /></Story>
<Story asChild name="q-whats-in"><QuestionScreen {visit} question="whats-in" initial={{ ...initial, contentAnswers: { language: "mild" } }} /></Story>
<Story asChild name="q-when"><QuestionScreen {visit} question="when" today="2027-01-01" initial={{ ...initial, release: "2027-01-30T12:00" }} /></Story>
<Story asChild name="Throw this draft away"><QuestionScreen {visit} question="line" {initial} confirm /></Story>
<Story asChild name="check"><CheckList game={{ ...game, state: "draft", everLive: false }} {answers} agreed acceptance="12% of games get in." report="clean" /></Story>
<Story asChild name="autocheck"><MachineReport {game} report={{ fileCount: 25, totalBytes: 34000000, unlistedHosts: ["api.mossrunner.dev"] }} /></Story>
<Story asChild name="sentback"><FixList game={{ ...game, state: "sent_back", everLive: false }} fixes={[
  { part: "upright_video", reason: "The clip shows a title screen for 20 seconds. Show the game being played.", fixed: false },
  { part: "about", reason: "Tell us what players do in the game.", fixed: false },
]} /></Story>
<Story asChild name="golive"><AcceptedScreen {game} count={8} sample /></Story>
<Story asChild name="live"><GameHome {game} /></Story>
<Story asChild name="r-page"><GamePageRoom game={{ ...game, parts: ["about"] }} {answers} posts={[post]} /></Story>
<Story asChild name="r-post"><UpdatePost {game} {post} pictures={[{ key: "moss", src: wide }, { key: "hill", src: upright }]} /></Story>
<Story asChild name="clips"><ClipsRoom {game} hint sample={{ upright, wide, pictures: wide }} /></Story>
<Story asChild name="r-numbers"><NumbersRoom {game} figures={{
  state: "ready", period: "7d", showsPlayerCount: true, peoplePlayed: 1240, newPlayers: 812, cameBack: 428,
  timePerPlayerMs: 900000, newWishlists: 86, retention: { nextDay: 38, afterWeek: 21, afterMonth: 9 },
  change: { peoplePlayed: 18, newPlayers: 22, cameBack: null, timePerPlayerMs: 120000, newWishlists: 4 },
  daily: [110, 140, 165, 145, 180, 251, 195].map((people, i) => ({ day: "2027-02-0" + (i + 1), people })),
}} /></Story>
<Story asChild name="takeoffp"><GameHome {game} confirm="take-off" /></Story>
<Story asChild name="throwq"><GameHome game={{ ...game, state: "taken_off" }} confirm="throw-away" /></Story>
