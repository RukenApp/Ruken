<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import {
    SetUp,
    type LookKey,
    type LooksView,
    type SetUpView,
    type SwitchAsk,
    type SwitchRow,
  } from "../features/staff/staff.browser.ts";
  import { pickMoneyWords } from "../lib/words/money/index.ts";
  import { pickSiteWords } from "../lib/words/site/index.ts";
  import { pickStoreWords } from "../lib/words/store/index.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const onback = () => {},
    onagain = async () => {},
    closed = {
      ...pickSiteWords("en").closed,
      buying: pickStoreWords("en").paused,
      payouts: pickMoneyWords("en").page.paused,
    },
    checkedAt = Date.parse("2026-12-17T18:00Z");
  const names = [
    "sign_ups",
    "buying",
    "payouts",
    "new_games",
    "ai_game_check",
    "ai_send_back",
    "ai_auto_hide",
    "ai_help",
  ] as const;
  const off = { at: "2026-12-17T16:10Z", by: "Theo", why: "Too much at once" },
    switches: SwitchRow[] = names.map(name => ({ name, off: null }));
  const stopped = (...which: SwitchRow["name"][]) =>
    switches.map(row => (which.includes(row.name) ? { ...row, off } : row));
  const ask: SwitchAsk = {
    id: "s".repeat(24),
    kind: "sign_ups",
    about: { id: "", name: null },
    by: "Theo",
    mine: false,
    why: "It is quiet again.",
    at: "2026-12-17T17:40Z",
    seat: "second",
  };
  // As it is in production today: nothing can go on yet, and only the owner could press.
  const looks: LooksView = {
    owner: false,
    first: { days: 0, agreed: 0, of: 0, ready: false },
    rows: [
      { name: "ai_looks", on: false, last: null, waits: ["checker", "limit", "privacy"] },
      { name: "ai_look_messages", on: false, last: null, waits: ["first", "privacy"] },
      { name: "ai_look_hide", on: false, last: null, waits: ["first"] },
      { name: "ai_look_care", on: false, last: null, waits: ["first", "guide", "privacy"] },
    ],
  };
  /** The owner's room, with some of them on and nothing left to wait for but the first. */
  const checks = (
    on: LookKey[],
    first: Partial<LooksView["first"]> = {},
    last: typeof off | null = null,
    owner = true,
  ): LooksView => ({
    owner,
    first: { ...looks.first, ...first },
    rows: looks.rows.map(row => ({
      ...row,
      on: on.includes(row.name),
      last,
      waits: row.name === "ai_looks" || on.includes("ai_looks") ? [] : ["first"],
    })),
  });
  const early = { days: 12, agreed: 20, of: 24 },
    enough = { days: 31, agreed: 49, of: 50, ready: true };
  const stoppedItself: LooksView = {
    ...checks(["ai_looks"], enough),
    rows: checks(["ai_looks"], enough).rows.map(row =>
      row.name === "ai_look_hide"
        ? { ...row, last: { at: off.at, by: "itself", why: "Staff put back more than 1 in 10 of what our AI hid" } }
        : row,
    ),
  };
  const view: SetUpView = {
    switches,
    looks,
    asks: [],
    sells: true,
    solo: false,
    up: {
      checkedAt,
      services: {
        site: "working",
        database: "working",
        decisions: "resting",
        writer: "resting",
        pictures: "unchecked",
        links: "rules",
        looks: "unchecked",
      },
    },
  };
  const looksAre = (state: typeof view.up.services.looks) => ({
    checkedAt,
    services: { ...view.up.services, looks: state },
  });
  const down: SetUpView = {
    ...view,
    up: { checkedAt, services: { ...view.up.services, database: "down", decisions: "practice", writer: "practice" } },
  };
</script>

<Story asChild name="SetUp up now"><SetUp {closed} {onback} {onagain} {view} /></Story>
<Story asChild name="SetUp live streams">
  <SetUp {closed} {onback} {onagain} view={{ ...view, switches: [...switches, { name: "live_streams", off: null }] }} />
</Story>
<Story asChild name="SetUp database down"><SetUp {closed} {onback} {onagain} view={down} /></Story>
<Story asChild name="SetUp checking"><SetUp {closed} {onback} {onagain} {view} sample={{ checking: true }} /></Story>
<Story asChild name="SetUp some off">
  <SetUp {closed} {onback} {onagain} view={{ ...view, switches: stopped("sign_ups", "ai_game_check") }} />
</Story>
<Story asChild name="SetUp left staff">
  <SetUp
    {closed}
    {onback}
    {onagain}
    view={{
      ...view,
      switches: switches.map(row => (row.name === "ai_auto_hide" ? { ...row, off: { ...off, by: null } } : row)),
    }}
  />
</Story>
<Story asChild name="SetUp turning off">
  <SetUp {closed} {onback} {onagain} {view} sample={{ asking: "sign_ups", reason: "flood" }} />
</Story>
<Story asChild name="SetUp turning off no reason">
  <SetUp {closed} {onback} {onagain} {view} sample={{ asking: "new_games" }} />
</Story>
<Story asChild name="SetUp turning off other">
  <SetUp
    {closed}
    {onback}
    {onagain}
    {view}
    sample={{ asking: "ai_send_back", reason: "other", typed: "It sent back a good game." }}
  />
</Story>
<Story asChild name="SetUp turning off saving">
  <SetUp {closed} {onback} {onagain} {view} sample={{ asking: "ai_auto_hide", reason: "broken", saving: true }} />
</Story>
<Story asChild name="SetUp turning off failed">
  <SetUp
    {closed}
    {onback}
    {onagain}
    {view}
    sample={{ asking: "ai_game_check", reason: "broken", says: "Something went wrong on our side. Try again." }}
  />
</Story>
<Story asChild name="SetUp turning on">
  <SetUp
    {closed}
    {onback}
    {onagain}
    view={{ ...view, switches: stopped("ai_game_check") }}
    sample={{ asking: "ai_game_check" }}
  />
</Story>
<Story asChild name="SetUp asking for a second yes">
  <SetUp
    {closed}
    {onback}
    {onagain}
    view={{ ...view, switches: stopped("sign_ups") }}
    sample={{ asking: "sign_ups", typed: "It is quiet again." }}
  />
</Story>
<Story asChild name="SetUp asking with no why">
  <SetUp
    {closed}
    {onback}
    {onagain}
    view={{ ...view, switches: stopped("sign_ups") }}
    sample={{ asking: "sign_ups", says: "Say why first." }}
  />
</Story>
<Story asChild name="SetUp asked">
  <SetUp
    {closed}
    {onback}
    {onagain}
    view={{ ...view, switches: stopped("sign_ups"), asks: [{ ...ask, mine: true, seat: "own" }] }}
  />
</Story>
<Story asChild name="SetUp second yes">
  <SetUp {closed} {onback} {onagain} view={{ ...view, switches: stopped("sign_ups"), asks: [ask] }} />
</Story>
<Story asChild name="SetUp two asks">
  <SetUp
    {closed}
    {onback}
    {onagain}
    view={{
      ...view,
      switches: stopped("sign_ups", "buying"),
      asks: [ask, { ...ask, id: "b".repeat(24), kind: "buying", why: "Refunds are fixed." }],
    }}
  />
</Story>
<Story asChild name="SetUp turning off buying">
  <SetUp {closed} {onback} {onagain} {view} sample={{ asking: "buying", reason: "broken" }} />
</Story>
<Story asChild name="SetUp turning off payouts">
  <SetUp {closed} {onback} {onagain} {view} sample={{ asking: "payouts", reason: "broken" }} />
</Story>
<Story asChild name="SetUp payouts waits for a yes">
  <SetUp
    {closed}
    {onback}
    {onagain}
    view={{
      ...view,
      switches: stopped("payouts"),
      asks: [{ ...ask, kind: "payouts", why: "Coinflow answers again." }],
    }}
  />
</Story>
<Story asChild name="SetUp nobody is paid yet">
  <SetUp {closed} {onback} {onagain} view={{ ...view, switches: switches.filter(({ name }) => name !== "payouts") }} />
</Story>
<Story asChild name="SetUp nothing sold yet">
  <SetUp {closed} {onback} {onagain} view={{ ...view, sells: false }} />
</Story>
<Story asChild name="SetUp alone">
  <SetUp
    {closed}
    {onback}
    {onagain}
    view={{ ...view, solo: true, switches: stopped("sign_ups"), asks: [{ ...ask, mine: true, seat: "alone" }] }}
  />
</Story>
<Story asChild name="SetUp new posts wait">
  <SetUp {closed} {onback} {onagain} view={{ ...view, looks: { ...looks, owner: true } }} />
</Story>
<Story asChild name="SetUp new posts can go on">
  <SetUp {closed} {onback} {onagain} view={{ ...view, looks: checks([]) }} />
</Story>
<Story asChild name="SetUp new posts on">
  <SetUp {closed} {onback} {onagain} view={{ ...view, looks: checks(["ai_looks"], early), up: looksAre("working") }} />
</Story>
<Story asChild name="SetUp new posts on, lead">
  <SetUp
    {closed}
    {onback}
    {onagain}
    view={{ ...view, looks: checks(["ai_looks"], early, null, false), up: looksAre("working") }}
  />
</Story>
<Story asChild name="SetUp new posts by the free checker">
  <SetUp {closed} {onback} {onagain} view={{ ...view, looks: checks(["ai_looks"], early), up: looksAre("free") }} />
</Story>
<Story asChild name="SetUp nothing checks new posts">
  <SetUp {closed} {onback} {onagain} view={{ ...view, looks: checks(["ai_looks"], early), up: looksAre("down") }} />
</Story>
<Story asChild name="SetUp new posts all on">
  <SetUp
    {closed}
    {onback}
    {onagain}
    view={{
      ...view,
      looks: checks(["ai_looks", "ai_look_messages", "ai_look_hide", "ai_look_care"], enough),
      up: looksAre("working"),
    }}
  />
</Story>
<Story asChild name="SetUp new posts turned off">
  <SetUp {closed} {onback} {onagain} view={{ ...view, looks: checks([], {}, off) }} />
</Story>
<Story asChild name="SetUp hiding stopped itself">
  <SetUp {closed} {onback} {onagain} view={{ ...view, looks: stoppedItself, up: looksAre("working") }} />
</Story>
<Story asChild name="SetUp turning new posts on">
  <SetUp {closed} {onback} {onagain} view={{ ...view, looks: checks([]) }} sample={{ look: { asking: "ai_looks" } }} />
</Story>
<Story asChild name="SetUp turning new posts on saving">
  <SetUp
    {closed}
    {onback}
    {onagain}
    view={{ ...view, looks: checks([]) }}
    sample={{ look: { asking: "ai_looks", saving: true } }}
  />
</Story>
<Story asChild name="SetUp turning new posts off">
  <SetUp
    {closed}
    {onback}
    {onagain}
    view={{ ...view, looks: checks(["ai_looks"], early) }}
    sample={{ look: { asking: "ai_looks", reason: "flood" } }}
  />
</Story>
<Story asChild name="SetUp hiding ready">
  <SetUp
    {closed}
    {onback}
    {onagain}
    view={{ ...view, looks: checks(["ai_looks"], enough) }}
    sample={{ look: { asking: "ai_look_hide" } }}
  />
</Story>
<Story asChild name="SetUp hiding sooner with no why">
  <SetUp
    {closed}
    {onback}
    {onagain}
    view={{ ...view, looks: checks(["ai_looks"], early) }}
    sample={{ look: { asking: "ai_look_hide", says: "Say why first." } }}
  />
</Story>
<Story asChild name="SetUp turned off">
  <SetUp
    {closed}
    {onback}
    {onagain}
    view={{ ...view, switches: stopped("new_games") }}
    sample={{ said: "Off: New games. It's in the record." }}
  />
</Story>
