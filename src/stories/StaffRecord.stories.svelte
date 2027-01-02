<script module lang="ts">
  import photo from "./clips/ladder/maker-photo.jpg";
  import { defineMeta } from "@storybook/sveltekit";
  import { Record, type RecordView } from "../features/staff/staff.browser.ts";
  const { Story } = defineMeta({ title: "Staff" });
  type Line = RecordView["lines"][number];
  const line = (id: string, at: string, action: string, more: Partial<Line> = {}): Line => ({
    id,
    at,
    action,
    actor: "person",
    actorName: "Theo",
    photo,
    job: "checker",
    room: "games",
    why: null,
    doneAlone: false,
    about: null,
    reasons: [],
    ...more,
  });
  const hop = { kind: "game", name: "Hop Lab" },
    long = "Bartholomew Featherstonehaugh-Cholmondeley";
  const presses = [
    line("a", "2026-12-22T17:40Z", "game.let_in", { about: hop }),
    line("b", "2026-12-22T17:12Z", "game.send_back", {
      about: { kind: "game", name: "Soup Day" },
      why: "Game files: The first level never ends.",
      reasons: [
        { part: "name", code: "rude" },
        { part: "files", code: "something_else" },
      ],
    }),
    line("c", "2026-12-22T16:02Z", "report.post.take_down", {
      actorName: "Ava",
      photo: null,
      job: "owner",
      room: "reports",
      about: { kind: "review", name: "Bog Bash" },
      reasons: [{ code: "hateful" }],
      doneAlone: true,
    }),
    line("d", "2026-12-21T22:30Z", "game.take_down", {
      actorName: "Sam",
      photo: null,
      job: "lead",
      about: { kind: "game", name: "Bog Bash" },
      why: "Copied from another game.",
    }),
  ];
  const ai = [
    line("e", "2026-12-22T15:20Z", "game.look", {
      actor: "ai",
      actorName: null,
      photo: null,
      job: null,
      room: "ai",
      about: hop,
    }),
  ];
  const looks = [
    line("f", "2026-12-22T15:05Z", "account.details", {
      actorName: "Kai",
      photo: null,
      job: "help",
      room: "find",
      about: { kind: "account", name: "Pebble" },
      why: "They wrote to Help.",
    }),
  ];
  const signIns = [
    line("g", "2026-12-22T14:58Z", "sign_in", { room: "sign_in" }),
    line("h", "2026-12-22T14:57Z", "sign_in.wrong_code", { room: "sign_in" }),
    line("i", "2026-12-20T14:10Z", "sign_in.reset", {
      actor: "system",
      actorName: null,
      photo: null,
      job: null,
      room: "sign_in",
    }),
  ];
  const view: RecordView = {
    all: true,
    show: null,
    today: "2026-12-22",
    next: "more",
    lines: [...presses.slice(0, 3), ...ai, ...looks, ...signIns.slice(0, 2), presses[3]!, signIns[2]!],
  };
  const only = (show: RecordView["show"], lines: Line[]): RecordView => ({ ...view, show, lines, next: null });
  const none = only(null, []),
    own: RecordView = { ...only(null, [presses[0]!, presses[1]!, ...signIns.slice(0, 2)]), all: false };
  const names = only(null, [
    line("j", "2026-12-22T17:40Z", "game.send_back", {
      actorName: long,
      photo: null,
      about: { kind: "game", name: "TheLongestNameAGameCanHaveWithoutOneSpace" },
      reasons: [{ part: "about", code: "something_else" }],
    }),
    // Somebody who left, a game that is gone, and a press that has no sentence yet.
    line("k", "2026-12-22T17:30Z", "game.let_in", {
      actorName: null,
      photo: null,
      about: { kind: "game", name: null },
    }),
    line("l", "2026-12-21T17:30Z", "later.press"),
  ]);
  const kept = only(null, [
    line("m", "2026-12-22T17:40Z", "report.post.leave_up", {
      actorName: "Ava",
      photo: null,
      job: "owner",
      room: "reports",
      about: { kind: "review", name: "Bog Bash" },
    }),
    line("n", "2026-12-22T17:30Z", "report.post.leave_up", {
      room: "reports",
      about: { kind: "reply", name: "Hop Lab" },
    }),
    line("o", "2026-12-22T17:20Z", "account.details", {
      actorName: "Kai",
      photo: null,
      job: "help",
      room: "find",
      about: { kind: "account", name: null },
      why: "They wrote to Help",
    }),
  ]);
  const many = { ...view, lines: Array.from({ length: 1001 }, (_, n) => ({ ...presses[n % 4]!, id: "n" + n })) };
</script>

<Story asChild name="Record ready"><Record {view} onback={() => {}} /></Story>
<Story asChild name="Record own lines"><Record view={own} onback={() => {}} /></Story>
<Story asChild name="Record what staff did"><Record view={only("presses", presses)} onback={() => {}} /></Story>
<Story asChild name="Record our AI"><Record view={only("ai", ai)} onback={() => {}} /></Story>
<Story asChild name="Record looked at details"><Record view={only("look_ups", looks)} onback={() => {}} /></Story>
<Story asChild name="Record sign-ins"><Record view={only("sign_ins", signIns)} onback={() => {}} /></Story>
<Story asChild name="Record found">
  <Record view={only(null, [presses[0]!, ...ai])} sample={{ search: "Hop Lab" }} onback={() => {}} />
</Story>
<Story asChild name="Record nothing found">
  <Record view={none} sample={{ search: "hpo lab" }} onback={() => {}} />
</Story>
<Story asChild name="Record own nothing found">
  <Record view={{ ...none, all: false }} sample={{ search: "hpo lab" }} onback={() => {}} />
</Story>
<Story asChild name="Record none like this"><Record view={only("ai", [])} onback={() => {}} /></Story>
<Story asChild name="Record own empty"><Record view={{ ...none, all: false }} onback={() => {}} /></Story>
<Story asChild name="Record kept up"><Record view={kept} onback={() => {}} /></Story>
<Story asChild name="Record empty"><Record view={none} onback={() => {}} /></Story>
<Story asChild name="Record loading">
  <Record {view} sample={{ now: "loading", search: "Hop Lab" }} onback={() => {}} />
</Story>
<Story asChild name="Record failed"><Record {view} sample={{ now: "failed" }} onback={() => {}} /></Story>
<Story asChild name="Record more"><Record {view} sample={{ now: "loadingMore" }} onback={() => {}} /></Story>
<Story asChild name="Record more failed"><Record {view} sample={{ now: "moreFailed" }} onback={() => {}} /></Story>
<Story asChild name="Record end">
  <Record view={{ ...view, next: null }} sample={{ now: "end" }} onback={() => {}} />
</Story>
<Story asChild name="Record saving"><Record {view} sample={{ saving: true }} onback={() => {}} /></Story>
<Story asChild name="Record saved">
  <Record
    {view}
    sample={{ said: { saved: "File saved: record-2026-12-22.csv. Saving is in the record too." } }}
    onback={() => {}}
  />
</Story>
<Story asChild name="Record not saved">
  <Record {view} sample={{ said: { failed: "The file didn't arrive. Try again." } }} onback={() => {}} />
</Story>
<Story asChild name="Record long names"><Record view={names} onback={() => {}} /></Story>
<Story asChild name="Record too many to save"><Record view={many} onback={() => {}} /></Story>
<Story asChild name="Record own too many to save"><Record view={{ ...many, all: false }} onback={() => {}} /></Story>
