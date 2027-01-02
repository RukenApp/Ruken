<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import {
    FirstWeek,
    Practice,
    type PersonView,
    type PracticeView,
    type RecordView,
    type WeekCall,
    type WeekView,
  } from "../features/staff/staff.browser.ts";
  import poster from "./clips/ladder/wide/poster.jpg";
  type RoomLine = RecordView["lines"][number];
  const { Story } = defineMeta({ title: "Staff" });
  const long = "Bartholomew Featherstonehaugh-Cholmondeley";
  const person: PersonView = {
    id: "f".repeat(24),
    name: "Rae",
    photo: null,
    own: false,
    job: "checker",
    firstWeek: true,
    paused: false,
    setUp: true,
    asked: false,
    left: null,
    version: "v",
    shut: null,
    makesLeads: true,
    since: "2026-12-14T18:00Z",
    pausedAt: null,
    off: null,
    lastHere: "2026-12-22T14:00Z",
    now: Date.parse("2026-12-22T18:00Z"),
    ticks: [],
  };
  const line = (
    id: string,
    action: string,
    kind: string,
    name: string | null,
    more: Partial<RoomLine> = {},
  ): RoomLine => ({
    id,
    at: "2026-12-22T15:00Z",
    actor: "person",
    actorName: "Rae",
    photo: null,
    job: "checker",
    action,
    room: "reports",
    why: null,
    doneAlone: false,
    about: { kind, name },
    reasons: [],
    ...more,
  });
  const calls: WeekCall[] = [
    { id: "1", href: "/staff/games/bog-bash", look: null, line: line("1", "game.let_in", "game", "Bog Bash") },
    {
      id: "2",
      href: null,
      look: null,
      line: line("2", "report.post.leave_up", "review", "Rain Cats", { why: "It says what they think." }),
      post: { kind: "review", game: "Rain Cats", stars: 2, words: "This maker copies every game." },
    },
    {
      id: "3",
      href: null,
      look: { by: "Ava", agreed: false, why: "The page copies another one. Take it down." },
      line: line("3", "report.page.leave_up", "page", "Mo", { at: "2026-12-21T15:00Z" }),
    },
    {
      id: "4",
      href: null,
      look: { by: null, agreed: true, why: null },
      line: line("4", "report.post.take_down", "talk", "Rain Cats", {
        at: "2026-12-20T15:00Z",
        reasons: [{ code: "scam" }],
      }),
    },
  ];
  const answers: WeekView["answers"] = [
    { id: "a", about: { kind: "game", name: "Moss Maze" }, call: "accept", team: "accept" },
    { id: "b", about: { kind: "review", name: null }, call: "leave", team: "take_down" },
  ];
  const week: WeekView = { person, practice: { done: 12, of: 20, same: 10 }, answers, calls, pages: [] };
  const own = { ...person, own: true, shut: "own" as const },
    mine: WeekView = {
      ...week,
      person: own,
      answers: [],
      pages: [
        { slug: "to-check", title: "To check" },
        { slug: "reports", title: "Reports" },
        { slug: "held", title: "Held" },
        { slug: "safety", title: "Safety" },
      ],
    };
  const over = { person: { ...person, firstWeek: false }, calls: [] };

  const game: PracticeView = {
    done: 11,
    of: 20,
    same: 10,
    now: {
      id: "a",
      kind: "game",
      game: "Bog Bash",
      maker: "Frogworks",
      picture: poster,
      rows: [
        { title: "One line", value: "Jump from leaf to leaf." },
        {
          title: "About",
          value: "Cross the bog before the sun goes down. Each leaf sinks a little faster than the last one.",
        },
        { title: "Age rating", value: "Ages 3 and up" },
      ],
    },
  };
  const post: PracticeView = {
    ...game,
    done: 12,
    now: { id: "b", kind: "review", game: "Rain Cats", stars: 2, words: "This maker copies every game." },
  };
  const talk: PracticeView = {
    ...game,
    now: {
      id: "c",
      kind: "talk",
      game: "Rain Cats",
      title: "Free coins here",
      words: "Type your password on my site and get coins. " + "Coins".repeat(20),
    },
  };
  const said = line("a", "game.let_in", "game", "Bog Bash", { actorName: "Ava" });
</script>

<Story asChild name="FirstWeek mine"><FirstWeek onback={() => {}} view={mine} /></Story>
<Story asChild name="FirstWeek mine on day one">
  <FirstWeek onback={() => {}} view={{ ...mine, practice: { done: 0, of: 20, same: 0 }, calls: [] }} />
</Story>
<Story asChild name="FirstWeek mine with nothing to practise on">
  <FirstWeek onback={() => {}} view={{ ...mine, practice: { done: 0, of: 0, same: 0 }, calls: calls.slice(0, 1) }} />
</Story>
<Story asChild name="FirstWeek mine is over">
  <FirstWeek onback={() => {}} view={{ ...mine, person: { ...own, firstWeek: false }, calls: [] }} />
</Story>
<Story asChild name="FirstWeek theirs"><FirstWeek onback={() => {}} view={week} /></Story>
<Story asChild name="FirstWeek theirs on day one">
  <FirstWeek
    onback={() => {}}
    view={{
      person: { ...person, name: long, setUp: false },
      practice: { done: 0, of: 20, same: 0 },
      answers: [],
      calls: [],
      pages: [],
    }}
  />
</Story>
<Story asChild name="FirstWeek of a Lead for a Lead">
  <FirstWeek onback={() => {}} view={{ ...week, person: { ...person, job: "lead", shut: "lead" } }} />
</Story>
<Story asChild name="FirstWeek theirs is over"><FirstWeek onback={() => {}} view={{ ...week, ...over }} /></Story>
<Story asChild name="FirstWeek agreed">
  <FirstWeek onback={() => {}} view={week} sample={{ said: "You agreed." }} />
</Story>
<Story asChild name="LookOver ready"><FirstWeek onback={() => {}} view={week} sample={{ open: "1" }} /></Story>
<Story asChild name="LookOver of a post">
  <FirstWeek onback={() => {}} view={{ ...week, person: { ...person, name: long } }} sample={{ open: "2" }} />
</Story>
<Story asChild name="LookOver of a long post">
  <FirstWeek
    onback={() => {}}
    view={{
      ...week,
      calls: calls.map(call =>
        call.post
          ? {
              ...call,
              post: {
                kind: "talk",
                game: "Rain Cats",
                title: "My whole story",
                words: "I got lost in the rain again.\n".repeat(60) + "The end.",
              },
            }
          : call,
      ),
    }}
    sample={{ open: "2" }}
  />
</Story>
<Story asChild name="LookOver of a long post not agreed">
  <FirstWeek
    onback={() => {}}
    view={{
      ...week,
      calls: calls.map(call =>
        call.post
          ? {
              ...call,
              post: {
                kind: "talk",
                game: "Rain Cats",
                title: "My whole story",
                words: "I got lost in the rain again.\n".repeat(60) + "The end.",
              },
            }
          : call,
      ),
    }}
    sample={{ open: "2", not: true, typed: "It is only a story." }}
  />
</Story>
<Story asChild name="LookOver of a post that is gone">
  <FirstWeek
    onback={() => {}}
    view={{ ...week, calls: calls.map(call => (call.post ? { ...call, post: undefined } : call)) }}
    sample={{ open: "2" }}
  />
</Story>
<Story asChild name="LookOver of a picture">
  <FirstWeek
    onback={() => {}}
    view={{
      ...week,
      calls: [{ id: "5", href: null, page: "/@mo", look: null, line: line("5", "held.show", "photo", "Mo") }],
    }}
    sample={{ open: "5" }}
  />
</Story>
<Story asChild name="LookOver of a link">
  <FirstWeek
    onback={() => {}}
    view={{
      ...week,
      calls: [
        {
          id: "6",
          href: null,
          post: { kind: "link", title: "My other page", words: "https://media.example/" + "a".repeat(80) },
          look: null,
          line: line("6", "held.show", "link", "Mo"),
        },
      ],
    }}
    sample={{ open: "6" }}
  />
</Story>
<Story asChild name="LookOver of an extra sent back">
  <FirstWeek
    onback={() => {}}
    view={{
      ...week,
      calls: [
        {
          id: "7",
          href: null,
          look: null,
          line: line("7", "listing.send_back", "extra", "Rain Cats", {
            room: "games",
            reasons: [{ code: "never_locked" }],
          }),
          post: {
            kind: "extra",
            game: "Rain Cats",
            title: "Umbrella levels",
            words: "Ten levels with an umbrella.",
            note: "Level 3 opens for everyone. Lock it too.",
          },
        },
      ],
    }}
    sample={{ open: "7" }}
  />
</Story>
<Story asChild name="LookOver of an achievement let in">
  <FirstWeek
    onback={() => {}}
    view={{
      ...week,
      calls: [
        {
          id: "8",
          href: null,
          look: null,
          line: line("8", "listing.accept", "achievement", "Rain Cats", { room: "games" }),
          post: {
            kind: "achievement",
            game: "Rain Cats",
            title: "Dry paws",
            words: "Finish a level and never touch the water.",
          },
        },
      ],
    }}
    sample={{ open: "8" }}
  />
</Story>
<Story asChild name="LookOver of a language let in">
  <FirstWeek
    onback={() => {}}
    view={{
      ...week,
      calls: [
        {
          id: "9",
          href: null,
          look: null,
          line: line("9", "listing.accept", "language", "Rain Cats", { room: "games" }),
          post: { kind: "language", game: "Rain Cats", title: "Français", words: "Garde tes pattes au sec.\nPluie" },
        },
      ],
    }}
    sample={{ open: "9" }}
  />
</Story>
<Story asChild name="LookOver not agreed">
  <FirstWeek onback={() => {}} view={week} sample={{ open: "1", not: true, typed: "It has ads in it." }} />
</Story>
<Story asChild name="LookOver saving">
  <FirstWeek onback={() => {}} view={week} sample={{ open: "1", saving: true }} />
</Story>
<Story asChild name="LookOver failed">
  <FirstWeek
    onback={() => {}}
    view={week}
    sample={{ open: "2", not: true, typed: "It has ads in it.", says: "We couldn’t confirm your decision. Try again." }}
  />
</Story>
<Story asChild name="TeamAsk work alone"><FirstWeek onback={() => {}} view={week} sample={{ alone: true }} /></Story>
<Story asChild name="Practice game"><Practice onback={() => {}} view={game} /></Story>
<Story asChild name="Practice review"><Practice onback={() => {}} view={post} /></Story>
<Story asChild name="Practice talk"><Practice onback={() => {}} view={talk} /></Story>
<Story asChild name="Practice saving"><Practice onback={() => {}} view={post} sample={{ saving: "leave" }} /></Story>
<Story asChild name="Practice failed">
  <Practice onback={() => {}} view={post} sample={{ says: "We couldn’t confirm your decision. Try again." }} />
</Story>
<Story asChild name="Practice same as the team">
  <Practice
    onback={() => {}}
    view={game}
    sample={{ answer: { call: "accept", team: "accept", line: said, next: post } }}
  />
</Story>
<Story asChild name="Practice not the same">
  <Practice
    onback={() => {}}
    view={post}
    sample={{
      answer: {
        call: "take_down",
        team: "leave",
        line: { ...calls[1]!.line, actorName: "Ava" },
        next: { done: 20, of: 20, same: 17, now: null },
      },
    }}
  />
</Story>
<Story asChild name="Practice done">
  <Practice onback={() => {}} view={{ done: 20, of: 20, same: 17, now: null }} />
</Story>
<Story asChild name="Practice nothing">
  <Practice onback={() => {}} view={{ done: 0, of: 0, same: 0, now: null }} />
</Story>
