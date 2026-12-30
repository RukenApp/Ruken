<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import {
    EditionQuestion,
    EditionScreen,
    GameHome,
    type MyEdition,
    NewVersion,
    QuestionScreen,
    VersionsRoom,
    ZipUpload,
    type VersionRow,
  } from "../features/studio/studio.browser.ts";
  import { words as p } from "../lib/words/editions/en.ts";
  import { words as w } from "../lib/words/versions/en.ts";

  const { Story } = defineMeta({ title: "Studio/Versions" });
  const visit = () => undefined;
  const game = { visit, slug: "moss-runner", name: "Moss Runner" };
  const home = {
    slug: game.slug,
    name: game.name,
    state: "live",
    everLive: true,
    sent: false,
    soon: null,
    parts: [],
    other: false,
  };
  const row = (
    number: number,
    state: VersionRow["state"],
    name: string | null,
    days: number,
    more: Partial<VersionRow> = {},
  ): VersionRow => ({
    number,
    label: "1." + number,
    name,
    state,
    days,
    size: "48 MB",
    ready: state === "before",
    why: [],
    ...more,
  });
  const live = row(4, "live", "Faster loading and a new boss", 6),
    waiting = row(5, "waiting", "Fixed the water level", 0);
  const rows = [
    waiting,
    live,
    row(3, "before", "The desert update", 60, { size: "46 MB" }),
    row(2, "unused", "Quieter frogs", 75),
    row(1, "before", null, 95, { ready: false }),
    row(0, "before", null, 220),
  ];
  const back = [
    row(5, "sentBack", "Fixed the water level", 1, { why: ["The game stops at level 3. Fix it, then send it again."] }),
    ...rows.slice(1),
  ];
  const forward = [
    waiting,
    { ...live, state: "before" as const, ready: true },
    { ...rows[2]!, state: "live" as const, ready: false, days: 0 },
    ...rows.slice(3),
  ];
  // A toast floats over the page until it goes, so what is under it has no button here for the catalogue to find covered.
  const quiet = forward.slice(2, 5),
    kept = [live, ...rows.slice(3, 5)];
  // The longest name a version may have, with no place to break it.
  const long = [
    row(12, "live", "Thunderstorm".repeat(5), 0, { size: "500 MB" }),
    row(11, "before", "The longest name that anybody may write for a version of a game here", 400),
  ];
  const at = "2026-12-26T12:00:00Z",
    now = Date.parse("2026-12-27T12:00:00Z");
  const send = { ...game, live, next: "1.5", now };
  const git = { title: "Fixed the water level", at };
  const asked = { slug: game.slug, name: game.name, draft: true };
  const zip = { slug: game.slug },
    going = { name: "moss-runner.zip", size: 48_000_000, sent: 31_000_000 };
  const calm = {
    fighting: "none",
    scary: "none",
    language: "none",
    drugs: "none",
    nudity: "none",
    gambling: "none",
    jokes: "none",
    lootBoxes: "none",
  } as const;
  const classic: MyEdition = {
    code: "classic",
    name: "Classic version",
    line: "The first ten levels, as they were in 2024.",
    adults: false,
    state: "live",
    out: true,
    outDays: 12,
    sentDays: 14,
    files: { repo: "pixel-fern/moss-runner", branch: "classic", folder: "", zip: null, size: "31 MB" },
    age: "age_7",
    content: calm,
    note: "",
    needs: [],
    why: null,
  };
  const uncut: MyEdition = {
    ...classic,
    code: "uncensored",
    name: "Uncensored version",
    line: "More blood and scarier bosses.",
    adults: true,
    state: "waiting",
    out: false,
    outDays: null,
    sentDays: 1,
    age: "age_18",
    files: { repo: null, branch: null, folder: "", zip: "uncensored.zip", size: "52 MB" },
  };
  const draft: MyEdition = {
    ...uncut,
    state: "draft",
    sentDays: null,
    age: null,
    content: null,
    files: { ...uncut.files, zip: null, size: null },
    needs: ["files", "ages"],
  };
  const ready: MyEdition = { ...uncut, state: "draft", sentDays: null },
    back2: MyEdition = {
      ...ready,
      state: "sent_back",
      why: "The game stops at the first boss. Fix it, then send it again.",
    };
  const picks = { visit, slug: game.slug, room: "/make/moss-runner/versions" },
    ask = { ...picks, name: game.name, grown: true };
  const projects = [{ fullName: "pixel-fern/moss-runner", defaultBranch: "main" }];
</script>

<Story asChild name="home"><GameHome game={home} version="1.4" /></Story>
<Story asChild name="home without its version"><GameHome game={home} version={null} /></Story>
<Story asChild name="versions"><VersionsRoom {...game} versions={rows} /></Story>
<Story asChild name="versions sent back"><VersionsRoom {...game} versions={back} /></Story>
<Story asChild name="versions one"><VersionsRoom {...game} versions={[row(0, "live", null, 3)]} /></Story>
<Story asChild name="versions long"><VersionsRoom {...game} versions={long} /></Story>
<Story asChild name="versions going back"><VersionsRoom {...game} versions={rows} asking={3} /></Story>
<Story asChild name="versions going forward"><VersionsRoom {...game} versions={forward} asking={4} /></Story>
<Story asChild name="versions went back">
  <VersionsRoom {...game} versions={quiet} notice={{ kind: "undo", message: w.list.now("1.3") }} />
</Story>
<Story asChild name="versions didn't go back">
  <VersionsRoom {...game} versions={kept} notice={{ kind: "failed", message: w.list.failedBack("1.4") }} />
</Story>
<Story asChild name="versions can't go back">
  <VersionsRoom {...game} versions={kept} notice={{ kind: "note", message: w.notReady }} />
</Story>
<Story asChild name="new version"><NewVersion {...send} {git} /></Story>
<Story asChild name="new version changing the words"><NewVersion {...send} {git} words /></Story>
<Story asChild name="new version with no words"><NewVersion {...send} git={{ title: null, at }} /></Story>
<Story asChild name="new version when GitHub is quiet"><NewVersion {...send} git="failed" /></Story>
<Story asChild name="new version from a .zip"><NewVersion {...send} git={null} /></Story>
<Story asChild name="new version with its .zip here">
  <NewVersion {...send} git={null} zip={{ name: "moss-runner.zip", bytes: 48_000_000 }} />
</Story>
<Story asChild name="new version sending"><NewVersion {...send} {git} status="sending" /></Story>
<Story asChild name="new version failed"><NewVersion {...send} {git} status="failed" /></Story>
<Story asChild name="question"><QuestionScreen {visit} question="files" initial={{ ...asked, source: "zip" }} /></Story>
<Story asChild name="question with its .zip here">
  <QuestionScreen
    {visit}
    question="files"
    initial={{ ...asked, source: "zip", madeWith: "godot", zip: { name: "moss-runner.zip" } }}
  />
</Story>
<Story asChild name="zip"><section class="studio rk-solid"><ZipUpload {...zip} /></section></Story>
<Story asChild name="zip sending">
  <section class="studio rk-solid"><ZipUpload {...zip} sample={{ state: "going", going }} /></section>
</Story>
<Story asChild name="zip opening" tags={["display"]}>
  <section class="studio rk-solid">
    <ZipUpload {...zip} sample={{ state: "opening", going: { ...going, sent: going.size } }} />
  </section>
</Story>
<Story asChild name="zip sent">
  <section class="studio rk-solid"><ZipUpload {...zip} done={{ name: going.name, bytes: going.size }} /></section>
</Story>
<Story asChild name="zip failed">
  <section class="studio rk-solid"><ZipUpload {...zip} sample={{ state: "failed", going }} /></section>
</Story>
<Story asChild name="zip too big">
  <section class="studio rk-solid">
    <ZipUpload {...zip} sample={{ state: "refused", title: w.zip.big("812 MB"), line: w.zip.bigLine }} />
  </section>
</Story>
<Story asChild name="zip without index.html">
  <section class="studio rk-solid">
    <ZipUpload {...zip} sample={{ state: "refused", title: w.zip.refused, line: w.zip.noIndex }} />
  </section>
</Story>
<Story asChild name="home with its versions"><GameHome game={home} version="1.4" editions={[classic, uncut]} /></Story>
<Story asChild name="picks"><VersionsRoom {...game} versions={kept} editions={[classic, uncut]} from={null} /></Story>
<Story asChild name="picks none yet"><VersionsRoom {...game} versions={kept} editions={[]} /></Story>
<Story asChild name="picks to finish"><VersionsRoom {...game} versions={kept} editions={[draft]} from="main" /></Story>
<Story asChild name="picks didn't load"><VersionsRoom {...game} versions={kept} editions={null} /></Story>
<Story asChild name="pick to finish"><EditionScreen {...picks} edition={draft} /></Story>
<Story asChild name="pick ready"><EditionScreen {...picks} edition={ready} /></Story>
<Story asChild name="pick waiting"><EditionScreen {...picks} edition={uncut} /></Story>
<Story asChild name="pick sent back"><EditionScreen {...picks} edition={back2} /></Story>
<Story asChild name="pick live"><EditionScreen {...picks} edition={classic} /></Story>
<Story asChild name="pick live and changed">
  <EditionScreen {...picks} edition={{ ...classic, state: "draft" }} />
</Story>
<Story asChild name="pick didn't send"><EditionScreen {...picks} edition={ready} sample={p.wrong.sites} /></Story>
<Story asChild name="pick throwing away"><EditionScreen {...picks} edition={classic} asking /></Story>
<Story asChild name="pick add"><EditionQuestion {...ask} step="words" /></Story>
<Story asChild name="pick add, maker under 18"><EditionQuestion {...ask} grown={false} step="words" /></Story>
<Story asChild name="pick add failed"><EditionQuestion {...ask} step="words" sample={p.wrong.same} /></Story>
<Story asChild name="pick words"><EditionQuestion {...ask} step="words" edition={uncut} /></Story>
<Story asChild name="pick files"><EditionQuestion {...ask} step="files" edition={uncut} {projects} /></Story>
<Story asChild name="pick ages too young">
  <EditionQuestion {...ask} step="ages" edition={{ ...uncut, content: calm }} />
</Story>
