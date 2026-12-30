<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import {
    AccountPage,
    StaffError,
    type AccountView,
    type BanAsk,
    type Details,
    type HoldRow,
    type RefundAsk,
    type RefundView,
    type Standing,
  } from "../features/staff/staff.browser.ts";
  // A plain picture of a game stands in for what a person has up.
  import picture from "../../tests/support/sample-game/0.jpg";
  const { Story } = defineMeta({ title: "Staff" });
  const now = Date.parse("2026-12-17T18:00Z");
  const none: Standing = {
    next: "warning",
    onStaff: false,
    strikes: [],
    holds: [],
    hold: null,
    ask: null,
    bans: "ask",
  };
  const strike = {
    id: "k1",
    reason: "scam",
    note: "The link in the game asked for a password.",
    at: "2026-11-02T10:00Z",
    fades: "2027-11-02T10:00Z",
    state: "counts",
  } as const;
  const hold: HoldRow = {
    id: "h1",
    reason: "harassment",
    at: "2026-12-16T10:00Z",
    until: "2026-12-23T10:00Z",
    state: "now",
  };
  const second: Standing = { ...none, next: "seven", strikes: [strike] };
  const held: Standing = {
    ...none,
    next: "thirty",
    strikes: [
      { ...strike, id: "k2", reason: "harassment", note: null, at: hold.at, fades: "2027-12-16T10:00Z" },
      strike,
    ],
    holds: [hold],
    hold,
  };
  /** Two at once: a strike's, given while a longer one ran. */
  const twice: Standing = {
    ...held,
    holds: [hold, { ...hold, id: "h0", reason: "scam", at: "2026-12-14T10:00Z", until: "2027-01-13T10:00Z" }],
    hold: { ...hold, id: "h0", reason: "scam", at: "2026-12-14T10:00Z", until: "2027-01-13T10:00Z" },
  };
  const past: Standing = {
    ...none,
    next: "forGood",
    strikes: [
      ...held.strikes,
      { ...strike, id: "k3", reason: "copied" },
      { ...strike, id: "k4", state: "faded", at: "2025-11-02T10:00Z" },
      { ...strike, id: "k5", reason: "other", note: null, state: "lifted" },
    ],
    holds: [
      { ...hold, state: "lifted" },
      { ...hold, id: "h2", state: "ended", until: "2026-11-09T10:00Z" },
    ],
  };
  const closed: Standing = {
    ...none,
    bans: null,
    holds: [{ ...hold, until: null, reason: "fraud" }],
    hold: { ...hold, until: null, reason: "fraud" },
  };
  const ask: BanAsk = {
    id: "k".repeat(24),
    kind: "ban",
    about: { id: "a".repeat(24), name: "Dana Marsh" },
    by: "Theo",
    mine: false,
    reason: "harassment",
    why: "They keep going after the same three people, on every new game.",
    at: "2026-12-17T10:00Z",
    seat: "second",
  };
  const asked = (more: Partial<BanAsk> = {}): Standing => ({ ...held, bans: null, ask: { ...ask, ...more } });
  const refund: RefundView = {
    open: true,
    may: true,
    last: { id: "p2", at: "2026-12-09T12:00Z", cents: 999 },
    step: "refund",
    given: null,
    ask: null,
    waits: null,
  };
  const refundAsk: RefundAsk = {
    id: "r".repeat(24),
    kind: "refund",
    about: ask.about,
    by: "Kai",
    mine: false,
    reason: "twice",
    cents: 999,
    why: "Charged twice",
    at: "2026-12-17T10:00Z",
    seat: "second",
  };
  const again: RefundView = {
    ...refund,
    last: { id: "p1", at: "2026-11-09T12:00Z", cents: 999 },
    step: "ask",
    given: "2026-12-17T12:00Z",
  };
  const waiting: RefundView = {
    ...again,
    step: null,
    ask: { state: "waiting", by: null, why: null },
    waits: { ...refundAsk, by: "Ava", mine: true, seat: "own" },
  };
  const view: AccountView = {
    refund,
    standing: second,
    strikes: true,
    lifts: true,
    member: true,
    extras: 2,
    now,
    id: "a".repeat(24),
    name: "Dana Marsh",
    handle: "danamarsh",
    since: "2026-03-04T12:00Z",
    state: "maker",
    reported: true,
    own: false,
    solo: false,
    law: false,
    page: "up",
    decide: "/staff/reports",
    everyones: true,
    pictures: [],
    owner: false,
    games: [
      { id: "one", name: "Bog Bash", state: "live", href: "#game" },
      { id: "two", name: "Bog Bash Uncensored", state: "sent_back", href: null },
    ],
    reports: [
      { kind: "game", count: 14 },
      { kind: "page", count: 1 },
    ],
    happened: [
      { id: "l2", action: "account.note", room: "find", by: "Theo", at: "2026-12-16T10:00Z" },
      { id: "l1", action: "account.strike", room: "safety", by: null, at: "2026-11-02T10:00Z" },
    ],
    notes: [
      {
        id: "n1",
        words: "Answered fast last time we wrote. Probably didn't know the ad tool was in 2.3.",
        by: "Theo",
        at: "2026-12-16T10:00Z",
      },
    ],
    olderNotes: false,
  };
  const fresh: AccountView = {
    ...view,
    name: "Pebble",
    handle: null,
    state: "member",
    member: false,
    extras: 0,
    reported: false,
    page: null,
    decide: null,
    everyones: false,
    standing: { ...none, bans: null },
    refund: { ...refund, last: null, step: null },
    strikes: false,
    lifts: false,
    games: [],
    reports: [],
    happened: [],
    notes: [],
  };
  /** Money opens the account a refund was asked for. */
  /** An ask whose yes takes the six numbers. Those are about money and never on this page, so a refund's card stands in here. A real refund's yes takes none. */
  const numbers: AccountView = {
    ...view,
    standing: { ...second, bans: null },
    strikes: false,
    lifts: false,
    decide: null,
    refund: { ...waiting, waits: { ...refundAsk, code: true } },
  };
  const money: AccountView = {
    ...view,
    standing: { ...second, bans: null },
    strikes: false,
    lifts: false,
    decide: null,
    refund: { ...waiting, waits: refundAsk },
  };
  const long: AccountView = {
    ...view,
    name: "Bartholomew Featherstonehaugh-Cholmondeley",
    handle: "bartholomew-featherstonehaugh",
    state: "gone",
    page: "down",
    standing: closed,
    refund: again,
    extras: null,
    notes: [
      {
        id: "n1",
        words: "Averyveryveryveryveryverylongwordwithnospaceinitatallthatmustnotspill\nand a second line.",
        by: null,
        at: "2026-12-16T10:00Z",
      },
    ],
  };
  const many: AccountView = {
    ...view,
    games: Array.from({ length: 40 }, (_, n) => ({
      id: "game" + n,
      name: "Bog Bash " + (n + 1),
      state: (["live", "draft", "waiting", "taken_off"] as const)[n % 4]!,
      href: n % 4 ? null : "#game" + n,
    })),
  };
  const notes: AccountView = {
    ...view,
    olderNotes: true,
    notes: Array.from({ length: 100 }, (_, n) => ({ ...view.notes[0]!, id: "n" + n })),
  };
  const up: AccountView = {
    ...view,
    pictures: [
      { kind: "photo", key: "photos/0000000000000001.jpg" },
      { kind: "banner", key: "pages/banners/0000000000000001.jpg" },
    ],
  };
  const details: Details = {
    phone: "+1 512 555 0142",
    extras: ["Season 2 pass", "Frog Island"],
    places: [
      { id: "s1", device: "phone", place: "AUSTIN, TX", at: "2026-12-17T16:00Z" },
      { id: "s2", device: "computer", place: "", at: "2026-12-10T16:00Z" },
    ],
  };
</script>

<Story asChild name="AccountPage ready"><AccountPage onback={() => {}} {view} /></Story>
<Story asChild name="AccountPage new"><AccountPage onback={() => {}} view={fresh} /></Story>
<Story asChild name="AccountPage long"><AccountPage onback={() => {}} view={long} /></Story>
<Story asChild name="AccountPage many games"><AccountPage onback={() => {}} view={many} /></Story>
<Story asChild name="AccountPage many notes"><AccountPage onback={() => {}} view={notes} /></Story>
<Story asChild name="AccountPage own">
  <AccountPage
    onback={() => {}}
    view={{
      ...view,
      name: "Ava",
      handle: "ava",
      state: "staff",
      standing: { ...second, bans: null },
      refund: { ...refund, step: null },
      own: true,
    }}
  />
</Story>
<Story asChild name="AccountPage own solo">
  <AccountPage
    onback={() => {}}
    view={{
      ...view,
      name: "Ava",
      handle: "ava",
      state: "staff",
      standing: { ...second, bans: null },
      refund: { ...refund, step: null },
      own: true,
      solo: true,
    }}
  />
</Story>
<Story asChild name="AccountPage pictures"><AccountPage onback={() => {}} view={up} lock={{ src: picture }} /></Story>
<Story asChild name="AccountPage pictures long">
  <AccountPage onback={() => {}} view={{ ...long, pictures: up.pictures }} lock={{ src: picture, failed: "photo" }} />
</Story>
<Story asChild name="AccountPage pictures lock">
  <AccountPage onback={() => {}} view={up} lock={{ src: picture, ask: "photo" }} />
</Story>
<Story asChild name="WhyGate asking"><AccountPage onback={() => {}} {view} why={{ phase: "asking" }} /></Story>
<Story asChild name="WhyGate picked">
  <AccountPage onback={() => {}} view={{ ...view, law: true }} why={{ phase: "asking", why: "report" }} />
</Story>
<Story asChild name="WhyGate busy">
  <AccountPage onback={() => {}} view={{ ...view, law: true }} why={{ phase: "asking", why: "report", busy: true }} />
</Story>
<Story asChild name="WhyGate open">
  <AccountPage onback={() => {}} {view} why={{ phase: "open", why: "report", details }} />
</Story>
<Story asChild name="WhyGate open nowhere">
  <AccountPage
    onback={() => {}}
    {view}
    why={{ phase: "open", why: "help", details: { ...details, extras: [], places: [] } }}
  />
</Story>
<Story asChild name="WhyGate open no phone">
  <AccountPage onback={() => {}} {view} why={{ phase: "open", why: "help", details: { ...details, phone: null } }} />
</Story>
<Story asChild name="WhyGate failed">
  <AccountPage onback={() => {}} {view} why={{ phase: "failed", why: "report" }} />
</Story>
<Story asChild name="StaffNote asking">
  <AccountPage onback={() => {}} {view} note={{ phase: "asking", typed: "Wrote to Dana about the ads." }} />
</Story>
<Story asChild name="StaffNote empty"><AccountPage onback={() => {}} {view} note={{ phase: "failed" }} /></Story>
<Story asChild name="StaffNote saving">
  <AccountPage onback={() => {}} {view} note={{ phase: "saving", typed: "Wrote to Dana about the ads." }} />
</Story>
<Story asChild name="StaffNote failed">
  <AccountPage onback={() => {}} {view} note={{ phase: "failed", typed: "Wrote to Dana about the ads." }} />
</Story>
<Story asChild name="StaffNote done"><AccountPage onback={() => {}} {view} note={{ phase: "done" }} /></Story>
<Story asChild name="AccountPage suspended">
  <AccountPage onback={() => {}} view={{ ...view, state: "paused", standing: held }} />
</Story>
<Story asChild name="AccountPage suspended, checker">
  <AccountPage
    onback={() => {}}
    view={{
      ...view,
      state: "paused",
      standing: held,
      lifts: false,
      refund: { ...refund, may: false, last: null, step: null },
    }}
  />
</Story>
<Story asChild name="AccountPage suspended twice">
  <AccountPage onback={() => {}} view={{ ...view, state: "paused", standing: twice }} />
</Story>
<Story asChild name="AccountPage three strikes">
  <AccountPage onback={() => {}} view={{ ...view, standing: past }} />
</Story>
<Story asChild name="AccountPage on staff">
  <AccountPage onback={() => {}} view={{ ...view, state: "staff", standing: { ...none, onStaff: true, bans: null } }} />
</Story>
<Story asChild name="AccountPage leaving"><AccountPage onback={() => {}} view={{ ...view, state: "leaving" }} /></Story>
<Story asChild name="AccountCall strike asking">
  <AccountPage onback={() => {}} {view} call={{ phase: "asking", call: "strike" }} />
</Story>
<Story asChild name="AccountCall strike picked">
  <AccountPage
    onback={() => {}}
    {view}
    call={{ phase: "asking", call: "strike", reason: "scam", typed: "It asked twice." }}
  />
</Story>
<Story asChild name="AccountCall strike saving">
  <AccountPage onback={() => {}} {view} call={{ phase: "saving", call: "strike", reason: "scam" }} />
</Story>
<Story asChild name="AccountCall strike failed">
  <AccountPage onback={() => {}} {view} call={{ phase: "failed", call: "strike", reason: "scam" }} />
</Story>
<Story asChild name="AccountCall strike no reason">
  <AccountPage onback={() => {}} {view} call={{ phase: "failed", call: "strike", says: "Pick a reason first." }} />
</Story>
<Story asChild name="AccountCall hold asking">
  <AccountPage onback={() => {}} {view} call={{ phase: "asking", call: "hold" }} />
</Story>
<Story asChild name="AccountCall lift asking">
  <AccountPage
    onback={() => {}}
    view={{ ...view, state: "paused", standing: held }}
    call={{ phase: "asking", call: "lift" }}
  />
</Story>
<Story asChild name="AccountCall lift two">
  <AccountPage
    onback={() => {}}
    view={{ ...view, state: "paused", standing: twice }}
    call={{ phase: "asking", call: "lift" }}
  />
</Story>
<Story asChild name="AccountCall lift no why">
  <AccountPage
    onback={() => {}}
    view={{ ...view, state: "paused", standing: held }}
    call={{ phase: "failed", call: "lift", says: "Say why first." }}
  />
</Story>
<Story asChild name="AccountCall done">
  <AccountPage
    onback={() => {}}
    view={{ ...view, state: "paused", standing: held }}
    call={{ phase: "done", call: "strike", says: "They're off until December 23, 2026. We told them why." }}
  />
</Story>
<Story asChild name="AccountCall ban asking">
  <AccountPage onback={() => {}} {view} call={{ phase: "asking", call: "ban" }} />
</Story>
<Story asChild name="AccountCall ban alone">
  <AccountPage
    onback={() => {}}
    view={{ ...view, standing: { ...second, bans: "alone" } }}
    call={{ phase: "asking", call: "ban", reason: "threats", typed: "Said where they live." }}
  />
</Story>
<Story asChild name="AccountCall ban saving">
  <AccountPage
    onback={() => {}}
    {view}
    call={{ phase: "saving", call: "ban", reason: "threats", typed: "Said where they live." }}
  />
</Story>
<Story asChild name="AccountCall ban no why">
  <AccountPage
    onback={() => {}}
    {view}
    call={{ phase: "failed", call: "ban", reason: "threats", says: "Say why first." }}
  />
</Story>
<Story asChild name="AskCard second">
  <AccountPage onback={() => {}} view={{ ...view, state: "paused", standing: asked() }} />
</Story>
<Story asChild name="AskCard alone">
  <AccountPage onback={() => {}} view={{ ...view, state: "paused", standing: asked({ mine: true, seat: "alone" }) }} />
</Story>
<Story asChild name="AskCard own">
  <AccountPage onback={() => {}} view={{ ...view, state: "paused", standing: asked({ mine: true, seat: "own" }) }} />
</Story>
<Story asChild name="AskCard first call">
  <AccountPage onback={() => {}} view={{ ...view, state: "paused", standing: asked({ seat: "first" }) }} />
</Story>
<Story asChild name="AskCard yes">
  <AccountPage onback={() => {}} view={{ ...view, state: "paused", standing: asked() }} answer={{ answer: "yes" }} />
</Story>
<Story asChild name="AskCard no">
  <AccountPage
    onback={() => {}}
    view={{ ...view, state: "paused", standing: asked() }}
    answer={{ answer: "no", typed: "A strike is enough this time." }}
  />
</Story>
<Story asChild name="AskCard no why">
  <AccountPage
    onback={() => {}}
    view={{ ...view, state: "paused", standing: asked() }}
    answer={{ answer: "no", says: "Say why first." }}
  />
</Story>
<Story asChild name="AskCard saving">
  <AccountPage
    onback={() => {}}
    view={{ ...view, state: "paused", standing: asked() }}
    answer={{ answer: "yes", saving: true }}
  />
</Story>
<Story asChild name="AskCard take back">
  <AccountPage
    onback={() => {}}
    view={{ ...view, state: "paused", standing: asked({ mine: true, seat: "own" }) }}
    answer={{ answer: "take-back" }}
  />
</Story>
<Story asChild name="RefundTile off">
  <AccountPage onback={() => {}} view={{ ...view, refund: { ...refund, open: false, last: null, step: null } }} />
</Story>
<Story asChild name="RefundTile refund asking">
  <AccountPage onback={() => {}} {view} refund={{ phase: "asking" }} />
</Story>
<Story asChild name="RefundTile refund saving">
  <AccountPage onback={() => {}} {view} refund={{ phase: "saving", reason: "twice" }} />
</Story>
<Story asChild name="RefundTile refund failed">
  <AccountPage
    onback={() => {}}
    {view}
    refund={{ phase: "failed", reason: "twice", says: "The refund didn't go through. Nothing changed. Try again." }}
  />
</Story>
<Story asChild name="RefundTile no answer">
  <AccountPage onback={() => {}} {view} refund={{ phase: "failed", reason: "twice" }} />
</Story>
<Story asChild name="RefundTile no reason">
  <AccountPage onback={() => {}} {view} refund={{ phase: "failed", says: "Pick a reason first." }} />
</Story>
<Story asChild name="RefundTile refunded">
  <AccountPage
    onback={() => {}}
    view={{ ...view, refund: again }}
    refund={{ phase: "done", says: "Refunded $9.99." }}
  />
</Story>
<Story asChild name="RefundTile ask asking">
  <AccountPage onback={() => {}} view={{ ...view, refund: again }} refund={{ phase: "asking", reason: "asked" }} />
</Story>
<Story asChild name="RefundTile asked Money">
  <AccountPage
    onback={() => {}}
    view={{ ...view, refund: waiting }}
    refund={{ phase: "done", says: "We asked Money. The answer shows here." }}
  />
</Story>
<Story asChild name="RefundTile said no">
  <AccountPage
    onback={() => {}}
    view={{ ...view, refund: { ...again, ask: { state: "no", by: "Noor", why: "They used it all month." } } }}
  />
</Story>
<Story asChild name="RefundTile refused after a yes">
  <AccountPage
    onback={() => {}}
    view={{ ...view, refund: { ...again, ask: { state: "refused", by: null, why: null } } }}
  />
</Story>
<Story asChild name="AskCard refund"><AccountPage onback={() => {}} view={money} /></Story>
<Story asChild name="AskCard refund yes">
  <AccountPage onback={() => {}} view={money} answer={{ answer: "yes" }} />
</Story>
<Story asChild name="AskCard refund no">
  <AccountPage onback={() => {}} view={money} answer={{ answer: "no", typed: "They used it all month." }} />
</Story>
<Story asChild name="AskCard your own money">
  <AccountPage
    onback={() => {}}
    view={{ ...numbers, refund: { ...waiting, waits: { ...refundAsk, code: true, seat: "first" } } }}
  />
</Story>
<Story asChild name="CodeBox empty"><AccountPage onback={() => {}} view={numbers} answer={{ answer: "yes" }} /></Story>
<Story asChild name="CodeBox typed">
  <AccountPage onback={() => {}} view={numbers} answer={{ answer: "yes", code: "204913" }} />
</Story>
<Story asChild name="CodeBox wrong">
  <AccountPage onback={() => {}} view={numbers} answer={{ answer: "yes", problem: "wrong" }} />
</Story>
<Story asChild name="CodeBox used">
  <AccountPage onback={() => {}} view={numbers} answer={{ answer: "yes", problem: "used" }} />
</Story>
<Story asChild name="CodeBox locked">
  <AccountPage onback={() => {}} view={numbers} answer={{ answer: "yes", problem: "locked" }} />
</Story>
<Story asChild name="CodeBox busy">
  <AccountPage onback={() => {}} view={numbers} answer={{ answer: "yes", code: "204913", saving: true }} />
</Story>
<Story asChild name="RefundTile alone asking">
  <AccountPage onback={() => {}} view={{ ...view, refund: { ...again, step: "alone" } }} refund={{ phase: "asking" }} />
</Story>
<Story asChild name="StaffError gone"><StaffError status={404} account onback={() => {}} /></Story>
<Story asChild name="StaffError gone, no Look up">
  <StaffError status={404} account finds={false} onback={() => {}} />
</Story>
<Story asChild name="StaffError limited"><StaffError status={429} account onback={() => {}} /></Story>
<Story asChild name="StaffError missing"><StaffError status={404} account={false} onback={() => {}} /></Story>
<Story asChild name="StaffError broke"><StaffError status={500} account={false} onback={() => {}} /></Story>
