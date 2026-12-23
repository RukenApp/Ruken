<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { Held, HiddenPosts, StaffPage, type HeldQueue, type HeldRow, type HiddenPost } from "../features/staff/staff.browser.ts";
  import photo from "./clips/ladder/maker-photo.jpg";
  import wide from "./clips/ladder/wide/poster.jpg";
  const { Story } = defineMeta({ title: "Staff" });
  const row = { handle: "fastfrog", name: "Fast Frog", link: null, picture: null, said: null, own: null };
  const rows: HeldRow[] = [
    { ...row, id: "banner", kind: "banner", since: "2026-12-16T09:00Z", picture: wide },
    { ...row, id: "photo", kind: "photo", name: "Pixel Fern", handle: "pixelfern", since: "2026-12-17T08:00Z", picture: photo, said: "slow" },
    { ...row, id: "link", kind: "link", since: "2026-12-17T16:00Z", said: "short", link: { title: "My shop", url: "https://bit.ly/fastfrog" } },
  ];
  const view: HeldQueue = { owner: false, now: Date.parse("2026-12-17T18:00Z"), show: "everything", rows, next: null, posts: [] };
  const long: HeldRow = { ...rows[2]!, id: "long", name: "Bartholomew Featherstonehaugh-Cholmondeley", handle: "bartholomew-featherstonehaugh",
    said: "letters", link: { title: "Every game I have ever made, all in one place", url: "https://xn--rken-1ra.example/" + "all-of-my-games/".repeat(12) } };
  const post: HiddenPost = { id: "post", kind: "review", name: "Pebble", game: "Moss Runner", title: null, words: "Send me your password for free coins.", since: "2026-12-17T17:00Z",
    ai: { state: "sure", verdict: "no", saw: "scam" }, own: null };
  const posts: HiddenPost[] = [post, { ...post, id: "talk", kind: "talk", title: "Free coins here", words: null }, { ...post, id: "own", kind: "answer", own: "on_your_game" }];
  const own = (kind: "other" | "alone"): HeldQueue => ({ ...view, rows: [{ ...rows[1]!, own: kind }, rows[2]!] });
  const onback = () => {};
</script>

{#snippet hidden(sample: "saving" | "failed" | "kept" | "back" | "gone")}<StaffPage title="Held" room="held" back="/staff/desk" phase="ready" {onback}><HiddenPosts {posts} now={view.now} {sample} /></StaffPage>{/snippet}
<Story asChild name="Held ready"><Held {onback} view={{ ...view, next: "more" }} /></Story>
<Story asChild name="Held AI fairly sure"><Held {onback} view={{ ...view, rows: rows.map(row => row.picture ? { ...row, ai: { state: "fairly", verdict: "no", saw: "" } } : row) }} /></Story>
<Story asChild name="Held posts"><Held {onback} view={{ ...view, posts }} /></Story>
<Story asChild name="Held only posts"><Held {onback} view={{ ...view, show: "posts", rows: [], posts }} /></Story>
<Story asChild name="HiddenPosts saving">{@render hidden("saving")}</Story>
<Story asChild name="HiddenPosts failed">{@render hidden("failed")}</Story>
<Story asChild name="HiddenPosts kept">{@render hidden("kept")}</Story>
<Story asChild name="HiddenPosts back">{@render hidden("back")}</Story>
<Story asChild name="HiddenPosts gone">{@render hidden("gone")}</Story>
<Story asChild name="Held shown"><Held {onback} {view} sample={{ clear: true }} /></Story>
<Story asChild name="Held picture failed"><Held {onback} view={{ ...view, rows: [{ ...rows[1]!, picture: "data:image/png," }, rows[2]!] }} /></Story>
<Story asChild name="Held picked"><Held {onback} {view} sample={{ picked: 2 }} /></Story>
<Story asChild name="Held keep out"><Held {onback} {view} sample={{ ask: "keep-out" }} /></Story>
<Story asChild name="Held keep out owner"><Held {onback} view={{ ...view, owner: true }} sample={{ ask: "keep-out" }} /></Story>
<Story asChild name="Held keep many out"><Held {onback} {view} sample={{ ask: "keep-out", picked: 3 }} /></Story>
<Story asChild name="Held show many"><Held {onback} {view} sample={{ ask: "show", picked: 3 }} /></Story>
<Story asChild name="Held lock"><Held {onback} {view} sample={{ ask: "lock" }} /></Story>
<Story asChild name="Held lock owner"><Held {onback} view={{ ...view, owner: true }} sample={{ ask: "lock" }} /></Story>
<Story asChild name="Held your own"><Held {onback} view={own("other")} /></Story>
<Story asChild name="Held your own alone"><Held {onback} view={own("alone")} sample={{ ask: "show" }} /></Story>
<Story asChild name="Held results"><Held {onback} {view} sample={{ results: ["no_file", "gone", "failed"] }} /></Story>
<Story asChild name="Held kept"><Held {onback} view={{ ...view, rows: [...rows, long] }} sample={{ said: "Kept out. We told them why." }} /></Story>
<Story asChild name="Held long"><Held {onback} view={{ ...view, rows: [long, rows[0]!] }} /></Story>
<Story asChild name="Held empty"><Held {onback} view={{ ...view, rows: [] }} /></Story>
<Story asChild name="Held loading"><Held {onback} {view} sample={{ phase: "loading" }} /></Story>
<Story asChild name="Held failed"><Held {onback} {view} sample={{ phase: "failed" }} /></Story>
<Story asChild name="Held more failed"><Held {onback} view={{ ...view, next: "more" }} sample={{ phase: "more-failed" }} /></Story>
