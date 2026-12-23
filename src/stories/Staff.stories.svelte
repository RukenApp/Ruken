<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { Desk, StaffShell, type Shell, PostCase, type ReportedPost, ToCheck, CaseScreen, ReportsList, ReportCase, type Queue, type Review, type Reported } from "../features/staff/staff.browser.ts";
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
    waiting: true, decided: null, own: null, rest: null, canRemove: true, canPlay: true, parts: ["name", "one_line", "files", "about", "pictures"],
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
    name: "Bog Bash", slug: "bog-bash", state: "live", version: "sample", own: null, rest: null, canRemove: true, reports: [
      { reason: "ads", note: "There's an ad between levels.", changedAt: new Date("2026-12-17T10:00Z") },
      { reason: "broken", note: "The second level doesn't start.", changedAt: new Date("2026-12-16T17:33Z") },
    ],
  };
  const post: ReportedPost = {
    id: "sample", kind: "review", game: { name: "Hop Lab" }, writer: "Pebble", stars: 2,
    words: "The new level is way too hard.", version: "sample", own: null,
    reports: [{ reason: "hateful", note: "Please check this.", at: "2026-12-17T10:00Z" }],
  };
  const review = { ...post, count: 1 };
  const answer = { ...review, kind: "answer" as const, stars: null, words: "Try the next level." };
  const talk = { ...answer, kind: "talk" as const, title: "Any tips?", words: "I keep falling." };
  /** Every room there will be, for each job that sees it (staff spec, section 2.4). */
  const own = ["first_week", "practice", "how", "record"] as const, cases = ["games", "reports", "held", "safety"] as const;
  const seen = {
    owner: ["desk", "find", "owner", ...cases, "set_up", "ai", "people", ...own], lead: ["desk", "find", ...cases, "set_up", "ai", "people", ...own],
    checker: ["desk", "find", ...cases, "ai", ...own], help: ["desk", "find", ...own], money: ["desk", "find", ...own], read_only: ["desk", ...own],
  } as const;
  const shell = (job: Shell["job"], name = "Ava", firstWeek = false): Shell =>
    ({ name, job, firstWeek, unreported: null, rooms: seen[job].map(id => ({ id, href: "#" + id })) });
  const reply = { ...answer, kind: "reply" as const, words: "Jump earlier!" };
</script>

<Story asChild name="ToCheck ready"><ToCheck onback={() => {}} view={queue} /></Story>
<Story asChild name="ToCheck empty"><ToCheck onback={() => {}} view={{ ...queue, waiting: [] }} /></Story>
<Story asChild name="CaseScreen ready"><CaseScreen onback={() => {}} {view} /></Story>
<Story asChild name="CaseScreen decided"><CaseScreen onback={() => {}} view={{ ...view, decided: "Gets in on Friday" }} /></Story>
<Story asChild name="CaseScreen own"><CaseScreen onback={() => {}} view={{ ...view, own: "yours" }} /></Story>
<Story asChild name="CaseScreen send back"><CaseScreen onback={() => {}} {view} initial="send-back" /></Story>
<Story asChild name="CaseScreen reported by them"><CaseScreen onback={() => {}} view={{ ...view, canRemove: false, rest: "down_reported" }} /></Story>
<Story asChild name="CaseScreen take down"><CaseScreen onback={() => {}} {view} initial="take-down" /></Story>
<Story asChild name="ReportsList ready"><ReportsList onback={() => {}} view={{
  help: [{ id: "answer", words: "Send me your password.", game: "Moss Runner", count: 1 }],
  reviews: [review, answer], talks: [talk, reply],
  games: [{ game: reported.slug, name: reported.name, count: 2 }, { game: "rain-cats", name: "Rain Cats", count: 1 }],
  pages: [{ name: "Fast Frog", handle: "fastfrog", reports: [{ reason: "copied", note: "That's my logo.", changedAt: new Date("2026-12-16T15:00Z") }] }],
}} /></Story>
<Story asChild name="ReportsList empty"><ReportsList onback={() => {}} view={{ help: [], reviews: [], talks: [], games: [], pages: [] }} /></Story>
<Story asChild name="ReportCase ready"><ReportCase onback={() => {}} view={reported} /></Story>
<Story asChild name="ReportCase own"><ReportCase onback={() => {}} view={{ ...reported, own: "reported" }} /></Story>
<Story asChild name="ReportCase only leave up"><ReportCase onback={() => {}} view={{ ...reported, canRemove: false, rest: "down_reported" }} /></Story>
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
<Story asChild name="PostCase own"><PostCase onback={() => {}} view={{ ...post, own: "yours" }} /></Story>
<Story asChild name="PostCase on their game"><PostCase onback={() => {}} view={{ ...post, own: "on_your_game" }} /></Story>
<Story asChild name="PostCase part of it theirs"><PostCase onback={() => {}} view={{ ...post, own: "part_yours" }} /></Story>
<Story asChild name="PostCase take down"><PostCase onback={() => {}} view={post} confirmDown /></Story>
{#snippet desk(view: Shell)}<StaffShell {view} current="desk"><Desk {view} /></StaffShell>{/snippet}
<Story asChild name="StaffShell owner">{@render desk(shell("owner"))}</Story>
<Story asChild name="StaffShell lead">{@render desk(shell("lead", "Sam"))}</Story>
<Story asChild name="StaffShell checker">{@render desk(shell("checker", "Rae", true))}</Story>
<Story asChild name="StaffShell help">{@render desk(shell("help", "Kai"))}</Story>
<Story asChild name="StaffShell money">{@render desk(shell("money", "Noor"))}</Story>
<Story asChild name="StaffShell read only">{@render desk(shell("read_only", "Lena"))}</Story>
<Story asChild name="StaffShell no rooms yet">{@render desk({ ...shell("help", "Kai"), rooms: [{ id: "desk", href: "#desk" }] })}</Story>
<Story asChild name="StaffShell queue"><StaffShell view={shell("checker", "Theo")} current="games"><ToCheck onback={() => {}} view={queue} /></StaffShell></Story>
<Story asChild name="StaffShell case"><StaffShell view={shell("checker", "Theo")} current="games"><CaseScreen onback={() => {}} {view} /></StaffShell></Story>
<Story asChild name="StaffShell open owner"><StaffShell view={shell("owner")} current="games" sample={{ open: true }}><ToCheck onback={() => {}} view={queue} /></StaffShell></Story>
<Story asChild name="StaffShell open long name"><StaffShell view={shell("checker", "Bartholomew Featherstonehaugh-Cholmondeley", true)} current="first_week" sample={{ open: true }}><Desk view={shell("checker")} /></StaffShell></Story>
<Story asChild name="MeCard rest"><StaffShell view={shell("lead", "Sam")} current="desk" sample={{ you: "rest" }}><Desk view={shell("lead", "Sam")} /></StaffShell></Story>
<Story asChild name="MeCard busy"><StaffShell view={shell("lead", "Sam")} current="desk" sample={{ you: "busy" }}><Desk view={shell("lead", "Sam")} /></StaffShell></Story>
<Story asChild name="MeCard failed"><StaffShell view={shell("lead", "Sam")} current="desk" sample={{ you: "failed" }}><Desk view={shell("lead", "Sam")} /></StaffShell></Story>
