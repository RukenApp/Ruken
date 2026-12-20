<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { PostCase, type ReportedPost, ToCheck, CaseScreen, ReportsList, ReportCase, type Queue, type Review, type Reported } from "../features/staff/staff.browser.ts";
  import wide from "./clips/wide.mp4";
  import poster from "./clips/ladder/wide/poster.jpg";
  import shot from "../../tests/support/sample-game/0.jpg";
  const { Story } = defineMeta({ title: "Staff" });
  const queue: Queue = {
    now: Date.parse("2026-12-17T18:00Z"), week: { day: "2026-12-18", taken: 6, seats: 10 },
    waiting: [
      { game: "hop-lab", name: "Hop Lab", maker: "Pixel Fern", kind: "game", flagged: true, since: "2026-12-15T18:00Z" },
      { game: "soup-day", name: "Soup Day", maker: "Frog Friends", kind: "back", flagged: false, since: "2026-12-17T11:00Z" },
      { game: "rain-cats", name: "Rain Cats", maker: "Mia", kind: "update", flagged: false, since: "2026-12-17T17:30Z" },
    ],
  };
  const view: Review = {
    slug: "hop-lab", name: "Hop Lab", maker: "Pixel Fern", kind: "update", admitted: 2, version: "sample",
    waiting: true, decided: null, canRemove: true, canPlay: true, parts: ["name", "one_line", "files", "about", "pictures"],
    rows: [
      { title: "One line", value: "Hop from one lily pad to the next.", before: null },
      { title: "About", value: "Bring the last firefly home before sunrise.", before: "Get home before sunrise." },
      { title: "Kind", value: "Jumping, Cozy", before: null }, { title: "Good to know", value: "Gamepad, Touch · Just you", before: null },
    ],
    changes: ["About", "Pictures"], clips: [{ src: wide, poster, label: "Wide, for computers", held: false }],
    pictures: [{ src: shot, held: true }], updates: [], sites: "Uses no other websites", size: "2 files, 1 MB",
    files: [{ path: "index.html", bytes: 256 }, { path: "game.js", bytes: 8192 }],
    findings: ["Says it plays without internet, but its files name play.example.com."],
  };
  const reported: Reported = {
    name: "Bog Bash", slug: "bog-bash", state: "live", version: "sample", reports: [
      { reason: "ads", note: "There's an ad between levels.", changedAt: new Date("2026-12-17T10:00Z") },
      { reason: "broken", note: "The second level doesn't start.", changedAt: new Date("2026-12-16T17:33Z") },
    ],
  };
  const post: ReportedPost = {
    id: "sample", kind: "review", game: { name: "Hop Lab" }, writer: "Pebble", stars: 2,
    words: "The new level is way too hard.", version: "sample",
    reports: [{ reason: "hateful", note: "Please check this.", at: "2026-12-17T10:00Z" }],
  };
  const review = { ...post, count: 1 };
  const answer = { ...review, kind: "answer" as const, stars: null, words: "Try the next level." };
  const talk = { ...answer, kind: "talk" as const, title: "Any tips?", words: "I keep falling." };
  const reply = { ...answer, kind: "reply" as const, words: "Jump earlier!" };
</script>

<Story asChild name="ToCheck ready"><ToCheck onback={() => {}} view={queue} /></Story>
<Story asChild name="ToCheck empty"><ToCheck onback={() => {}} view={{ ...queue, waiting: [] }} /></Story>
<Story asChild name="CaseScreen ready"><CaseScreen onback={() => {}} {view} /></Story>
<Story asChild name="CaseScreen decided"><CaseScreen onback={() => {}} view={{ ...view, decided: "Gets in on Friday" }} /></Story>
<Story asChild name="CaseScreen send back"><CaseScreen onback={() => {}} {view} initial="send-back" /></Story>
<Story asChild name="CaseScreen take down"><CaseScreen onback={() => {}} {view} initial="take-down" /></Story>
<Story asChild name="ReportsList ready"><ReportsList onback={() => {}} view={{
  help: [{ id: "answer", words: "Send me your password.", game: "Moss Runner", count: 1 }],
  reviews: [review, answer], talks: [talk, reply],
  games: [{ game: reported.slug, name: reported.name, count: 2 }, { game: "rain-cats", name: "Rain Cats", count: 1 }],
  pages: [{ name: "Fast Frog", handle: "fastfrog", reports: [{ reason: "copied", note: "That's my logo.", changedAt: new Date("2026-12-16T15:00Z") }] }],
}} /></Story>
<Story asChild name="ReportCase ready"><ReportCase onback={() => {}} view={reported} /></Story>
<Story asChild name="ReportCase take down"><ReportCase onback={() => {}} view={reported} initial="take-down" /></Story>
<Story asChild name="ReportCase leave up"><ReportCase onback={() => {}} view={reported} initial="leave-up" /></Story>
<Story asChild name="PostCase review ready"><PostCase onback={() => {}} view={review} /></Story>
<Story asChild name="PostCase answer ready"><PostCase onback={() => {}} view={answer} /></Story>
<Story asChild name="PostCase talk ready"><PostCase onback={() => {}} view={talk} /></Story>
<Story asChild name="PostCase reply ready"><PostCase onback={() => {}} view={reply} /></Story>
<Story asChild name="PostCase deciding"><PostCase onback={() => {}} view={post} initial="deciding" /></Story>
<Story asChild name="PostCase decided"><PostCase onback={() => {}} view={post} initial="decided" /></Story>
<Story asChild name="PostCase conflict"><PostCase onback={() => {}} view={post} initial="conflict" /></Story>
<Story asChild name="PostCase failed"><PostCase onback={() => {}} view={post} initial="failed" /></Story>
<Story asChild name="PostCase take down"><PostCase onback={() => {}} view={post} confirmDown /></Story>
