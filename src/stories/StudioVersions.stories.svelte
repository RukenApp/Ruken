<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { GameHome, NewVersion, QuestionScreen, VersionsRoom, ZipUpload, type VersionRow } from "../features/studio/studio.browser.ts";
  import { words as w } from "../lib/words/versions/en.ts";

  const { Story } = defineMeta({ title: "Studio/Versions" });
  const visit = () => undefined;
  const game = { visit, slug: "moss-runner", name: "Moss Runner" };
  const home = { slug: game.slug, name: game.name, state: "live", everLive: true, sent: false, soon: null, parts: [], other: false };
  const row = (number: number, state: VersionRow["state"], name: string | null, days: number, more: Partial<VersionRow> = {}): VersionRow =>
    ({ number, label: "1." + number, name, state, days, size: "48 MB", ready: state === "before", why: [], ...more });
  const live = row(4, "live", "Faster loading and a new boss", 6), waiting = row(5, "waiting", "Fixed the water level", 0);
  const rows = [waiting, live, row(3, "before", "The desert update", 60, { size: "46 MB" }), row(2, "unused", "Quieter frogs", 75), row(1, "before", null, 95, { ready: false }), row(0, "before", null, 220)];
  const back = [row(5, "sentBack", "Fixed the water level", 1, { why: ["The game stops at level 3. Fix it, then send it again."] }), ...rows.slice(1)];
  const forward = [waiting, { ...live, state: "before" as const, ready: true }, { ...rows[2]!, state: "live" as const, ready: false, days: 0 }, ...rows.slice(3)];
  // A toast floats over the page until it goes, so what is under it has no button here for the catalogue to find covered.
  const quiet = forward.slice(2, 5), kept = [live, ...rows.slice(3, 5)];
  // The longest name a version may have, with no place to break it.
  const long = [row(12, "live", "Thunderstorm".repeat(5), 0, { size: "500 MB" }), row(11, "before", "The longest name that anybody may write for a version of a game here", 400)];
  const at = "2026-12-26T12:00:00Z", now = Date.parse("2026-12-27T12:00:00Z");
  const send = { ...game, live, next: "1.5", now };
  const git = { title: "Fixed the water level", at };
  const asked = { slug: game.slug, name: game.name, draft: true };
  const zip = { slug: game.slug }, going = { name: "moss-runner.zip", size: 48_000_000, sent: 31_000_000 };
</script>

<Story asChild name="home"><GameHome game={home} version="1.4" /></Story>
<Story asChild name="home without its version"><GameHome game={home} version={null} /></Story>
<Story asChild name="versions"><VersionsRoom {...game} versions={rows} /></Story>
<Story asChild name="versions sent back"><VersionsRoom {...game} versions={back} /></Story>
<Story asChild name="versions one"><VersionsRoom {...game} versions={[row(0, "live", null, 3)]} /></Story>
<Story asChild name="versions long"><VersionsRoom {...game} versions={long} /></Story>
<Story asChild name="versions going back"><VersionsRoom {...game} versions={rows} asking={3} /></Story>
<Story asChild name="versions going forward"><VersionsRoom {...game} versions={forward} asking={4} /></Story>
<Story asChild name="versions went back"><VersionsRoom {...game} versions={quiet} notice={{ kind: "undo", message: w.list.now("1.3") }} /></Story>
<Story asChild name="versions didn't go back"><VersionsRoom {...game} versions={kept} notice={{ kind: "failed", message: w.list.failedBack("1.4") }} /></Story>
<Story asChild name="versions can't go back"><VersionsRoom {...game} versions={kept} notice={{ kind: "note", message: w.notReady }} /></Story>
<Story asChild name="new version"><NewVersion {...send} {git} /></Story>
<Story asChild name="new version changing the words"><NewVersion {...send} {git} words /></Story>
<Story asChild name="new version with no words"><NewVersion {...send} git={{ title: null, at }} /></Story>
<Story asChild name="new version when GitHub is quiet"><NewVersion {...send} git="failed" /></Story>
<Story asChild name="new version from a .zip"><NewVersion {...send} git={null} /></Story>
<Story asChild name="new version with its .zip here"><NewVersion {...send} git={null} zip={{ name: "moss-runner.zip", bytes: 48_000_000 }} /></Story>
<Story asChild name="new version sending"><NewVersion {...send} {git} status="sending" /></Story>
<Story asChild name="new version failed"><NewVersion {...send} {git} status="failed" /></Story>
<Story asChild name="question"><QuestionScreen {visit} question="files" initial={{ ...asked, source: "zip" }} /></Story>
<Story asChild name="question with its .zip here"><QuestionScreen {visit} question="files" initial={{ ...asked, source: "zip", madeWith: "godot", zip: { name: "moss-runner.zip" } }} /></Story>
<Story asChild name="zip"><section class="studio rk-solid"><ZipUpload {...zip} /></section></Story>
<Story asChild name="zip sending"><section class="studio rk-solid"><ZipUpload {...zip} sample={{ state: "going", going }} /></section></Story>
<Story asChild name="zip opening" tags={["display"]}><section class="studio rk-solid"><ZipUpload {...zip} sample={{ state: "opening", going: { ...going, sent: going.size } }} /></section></Story>
<Story asChild name="zip sent"><section class="studio rk-solid"><ZipUpload {...zip} done={{ name: going.name, bytes: going.size }} /></section></Story>
<Story asChild name="zip failed"><section class="studio rk-solid"><ZipUpload {...zip} sample={{ state: "failed", going }} /></section></Story>
<Story asChild name="zip too big"><section class="studio rk-solid"><ZipUpload {...zip} sample={{ state: "refused", title: w.zip.big("812 MB"), line: w.zip.bigLine }} /></section></Story>
<Story asChild name="zip without index.html"><section class="studio rk-solid"><ZipUpload {...zip} sample={{ state: "refused", title: w.zip.refused, line: w.zip.noIndex }} /></section></Story>
