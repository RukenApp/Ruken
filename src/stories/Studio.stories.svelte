<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { MakerDeal, QuestionScreen, StudioHome, YourGames } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Studio/Adding a game" });
  const visit = () => undefined;
  const maker = { name: "Pixel Fern", handle: "pixelfern" };
  const initial = { name: "Moss Runner", slug: "moss-runner", oneLine: "Jump, grab the coins, dodge the purple things.",
    kind: ["jumping", "cute"], playerModes: ["alone"], controls: ["gamepad", "touch"], playsOffline: true };
  const projects = [{ fullName: "pixelfern/moss-runner", defaultBranch: "main" }];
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
