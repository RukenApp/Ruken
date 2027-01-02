<script module lang="ts">
  import photo from "./clips/ladder/maker-photo.jpg";
  import { defineMeta } from "@storybook/sveltekit";
  import {
    Team,
    TeamPerson,
    type PersonFound,
    type PersonView,
    type TeamRow,
    type TeamView,
  } from "../features/staff/staff.browser.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const row = (letter: string, name: string, job: TeamRow["job"], more: Partial<TeamRow> = {}): TeamRow => ({
    id: letter.repeat(24),
    name,
    photo: null,
    own: false,
    job,
    firstWeek: false,
    paused: false,
    setUp: true,
    asked: false,
    left: null,
    ...more,
  });
  const ava = row("a", "Ava", "owner", { own: true, photo }),
    long = "Bartholomew Featherstonehaugh-Cholmondeley";
  const view: TeamView = {
    makesLeads: true,
    calls: { ["f".repeat(24)]: 2 },
    people: [
      ava,
      row("b", "Kai", "help"),
      row("j", "Jun", "checker", { asked: true }),
      row("c", "Lena", "read_only", { setUp: false }),
      row("d", "Mo", "help", { left: "2026-10-02T17:00Z" }),
      row("e", "Noor", "money", { paused: true }),
      row("f", "Rae", "checker", { firstWeek: true }),
      row("g", "Sam", "lead"),
      row("h", long, "checker"),
    ],
  };
  const lead: TeamView = {
    makesLeads: false,
    calls: {},
    people: view.people.map(one => ({ ...one, own: one.name === "Sam" })),
  };
  const ivy: PersonFound = {
    id: "i".repeat(24),
    name: "Ivy Chen",
    handle: "ivy",
    since: "2026-03-04T12:00Z",
    state: "member",
    reported: false,
  };

  const kai: PersonView = {
    ...view.people[1]!,
    version: "v",
    shut: null,
    makesLeads: true,
    since: "2026-06-04T12:00Z",
    pausedAt: null,
    off: null,
    lastHere: "2026-12-22T14:00Z",
    now: Date.parse("2026-12-22T18:00Z"),
    ticks: [
      { room: "to_check", state: "off", by: null, at: null },
      { room: "safety", state: "off", by: null, at: null },
      { room: "help", state: "inJob", by: null, at: null },
      { room: "money", state: "on", by: "Ava", at: "2026-12-01T18:00Z" },
      { room: "record", state: "off", by: null, at: null },
      { room: "set_up", state: "off", by: null, at: null },
    ],
  };
  const all = kai.ticks.map(tick => ({ ...tick, state: "inJob" as const, by: null, at: null }));
  const sam: PersonView = { ...kai, name: "Sam", job: "lead", shut: "lead", makesLeads: false, ticks: all };
  const gone: PersonView = { ...kai, left: "2026-12-22T17:00Z", off: { by: "Ava", why: "Changed jobs" } };
</script>

<Story asChild name="Team ready"><Team onback={() => {}} {view} /></Story>
<Story asChild name="Team solo"><Team onback={() => {}} view={{ makesLeads: true, calls: {}, people: [ava] }} /></Story>
<Story asChild name="Team added">
  <Team onback={() => {}} {view} said="Ivy Chen is on staff. Tell them to sign in at ruken.io/staff/sign-in." />
</Story>
<Story asChild name="AddPerson blank"><Team onback={() => {}} {view} sample={{}} /></Story>
<Story asChild name="AddPerson found">
  <Team onback={() => {}} {view} sample={{ typed: "ivy", found: ivy, job: "help", code: "482913" }} />
</Story>
<Story asChild name="AddPerson with strikes">
  <Team
    onback={() => {}}
    {view}
    sample={{ typed: "ivy", found: { ...ivy, strikeCount: 2 }, job: "checker", code: "482913" }}
  />
</Story>
<Story asChild name="AddPerson for a Lead">
  <Team onback={() => {}} view={lead} sample={{ typed: "ivy", found: ivy }} />
</Story>
<Story asChild name="AddPerson nobody">
  <Team onback={() => {}} {view} sample={{ typed: "ivvy", look: "none" }} />
</Story>
<Story asChild name="AddPerson suspended">
  <Team onback={() => {}} {view} sample={{ typed: "ivy", found: { ...ivy, state: "paused" }, job: "help" }} />
</Story>
<Story asChild name="AddPerson left before">
  <Team
    onback={() => {}}
    {view}
    sample={{ typed: "mo", found: { ...ivy, id: "d".repeat(24), name: "Mo" }, job: "help" }}
  />
</Story>
<Story asChild name="AddPerson unsure">
  <Team onback={() => {}} {view} sample={{ typed: "ivy", look: "unsure", says: "This didn't load" }} />
</Story>
<Story asChild name="AddPerson saving">
  <Team onback={() => {}} {view} sample={{ typed: "ivy", found: ivy, job: "help", code: "482913", saving: true }} />
</Story>
<Story asChild name="AddPerson failed">
  <Team
    onback={() => {}}
    {view}
    sample={{
      typed: "ivy",
      found: ivy,
      job: "help",
      code: "482913",
      says: "We couldn’t confirm your decision. Try again.",
    }}
  />
</Story>
<Story asChild name="TeamPerson ready"><TeamPerson onback={() => {}} view={kai} /></Story>
<Story asChild name="TeamPerson new">
  <TeamPerson onback={() => {}} view={{ ...kai, name: long, firstWeek: true, setUp: false, lastHere: null }} />
</Story>
<Story asChild name="TeamPerson lost their phone">
  <TeamPerson onback={() => {}} view={{ ...kai, asked: true }} />
</Story>
<Story asChild name="TeamPerson paused">
  <TeamPerson onback={() => {}} view={{ ...kai, paused: true, pausedAt: "2026-12-20T18:00Z" }} />
</Story>
<Story asChild name="TeamPerson left"><TeamPerson onback={() => {}} view={gone} /></Story>
<Story asChild name="TeamPerson lead"><TeamPerson onback={() => {}} view={sam} /></Story>
<Story asChild name="TeamPerson owner">
  <TeamPerson onback={() => {}} view={{ ...sam, name: "Ava", job: "owner", shut: "owner" }} />
</Story>
<Story asChild name="TeamPerson own">
  <TeamPerson onback={() => {}} view={{ ...sam, name: "Ava", job: "owner", own: true, shut: "own" }} />
</Story>
<Story asChild name="TeamPerson saving a tick">
  <TeamPerson onback={() => {}} view={kai} sample={{ saving: "tick-money" }} />
</Story>
<Story asChild name="TeamPerson with money on"><TeamPerson onback={() => {}} view={{ ...kai, pays: true }} /></Story>
<Story asChild name="TeamAsk money tick">
  <TeamPerson
    onback={() => {}}
    view={{
      ...kai,
      pays: true,
      ticks: kai.ticks.map(one => (one.room === "money" ? { room: "money", state: "off", by: null, at: null } : one)),
    }}
    sample={{ ask: { do: "tick", tick: "money" } }}
  />
</Story>
<Story asChild name="TeamAsk let back in">
  <TeamPerson
    onback={() => {}}
    view={{ ...kai, paused: true, pausedAt: "2026-12-20T18:00Z" }}
    sample={{ ask: { do: "let-back" }, picked: { code: "482913" }, saving: "let-back" }}
  />
</Story>
<Story asChild name="TeamPerson done">
  <TeamPerson onback={() => {}} view={kai} sample={{ said: "Saved. It's in the record." }} />
</Story>
<Story asChild name="TeamAsk tick">
  <TeamPerson onback={() => {}} view={kai} sample={{ ask: { do: "tick", tick: "safety" } }} />
</Story>
<Story asChild name="TeamAsk job">
  <TeamPerson
    onback={() => {}}
    view={kai}
    sample={{ ask: { do: "job" }, picked: { job: "checker", code: "482913" } }}
  />
</Story>
<Story asChild name="TeamAsk job for a Lead">
  <TeamPerson onback={() => {}} view={{ ...kai, makesLeads: false }} sample={{ ask: { do: "job" } }} />
</Story>
<Story asChild name="TeamAsk job for a long name">
  <TeamPerson
    onback={() => {}}
    view={{ ...kai, name: "Wolfeschlegelsteinhausenbergerdorff" }}
    sample={{ ask: { do: "job" }, picked: { job: "read_only", code: "482913" } }}
  />
</Story>
<Story asChild name="TeamAsk reset">
  <TeamPerson onback={() => {}} view={kai} sample={{ ask: { do: "reset" } }} />
</Story>
<Story asChild name="TeamAsk wrong numbers">
  <TeamPerson onback={() => {}} view={kai} sample={{ ask: { do: "reset" }, problem: "wrong" }} />
</Story>
<Story asChild name="TeamAsk put back">
  <TeamPerson onback={() => {}} view={gone} sample={{ ask: { do: "put-back" } }} />
</Story>
<Story asChild name="TeamAsk pause">
  <TeamPerson onback={() => {}} view={kai} sample={{ ask: { do: "pause" }, picked: { typed: "Away until May" } }} />
</Story>
<Story asChild name="TeamAsk pause for a long name">
  <TeamPerson onback={() => {}} view={{ ...kai, name: long }} sample={{ ask: { do: "pause" } }} />
</Story>
<Story asChild name="TeamAsk off">
  <TeamPerson
    onback={() => {}}
    view={{ ...kai, name: long }}
    sample={{ ask: { do: "end" }, picked: { reason: "left" } }}
  />
</Story>
<Story asChild name="TeamAsk off other">
  <TeamPerson
    onback={() => {}}
    view={kai}
    sample={{ ask: { do: "end" }, picked: { reason: "other", typed: "Found a new job" } }}
  />
</Story>
<Story asChild name="TeamAsk saving">
  <TeamPerson
    onback={() => {}}
    view={kai}
    sample={{ ask: { do: "pause" }, picked: { typed: "Away until May" }, saving: "pause" }}
  />
</Story>
<Story asChild name="TeamAsk failed">
  <TeamPerson
    onback={() => {}}
    view={kai}
    sample={{
      ask: { do: "job" },
      picked: { job: "checker" },
      says: "Someone changed this while you had it open. Open it again to see the latest.",
    }}
  />
</Story>
