<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { Desk, MoneyQuestions, MonthClose, RukenMoney, type AskSeat, type CloseRow, type CloseView, type ClosingMonth, type MoneySpan, type MoneyView, type MonthSeen, type QuestionsView } from "../features/staff/staff.browser.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const onback = () => {};
  const november: MoneySpan = { month: "2026-11", state: "final", finalOn: "2026-12-10", paidOn: "2026-12-15", percent: 30, in: 3_397_788, memberships: 1_998_000, extras: 1_399_788, sold: 2_812, back: 8_991, turned: 0, disputed: 499, earlier: 0, aside: 0, split: 0, freed: 0,
    makers: 1_809_000, owed: 1_809_000, onward: 0, brought: 0, ruken: 1_329_177, fees: 245_620, costs: 5_000, again: 0, fixed: 0, paid: 0 };
  const december: MoneySpan = { ...november, month: "2026-12", state: "open", finalOn: null, paidOn: "2027-01-15", in: 120_000, memberships: 100_000, extras: 20_000, sold: 40, back: 0, disputed: 0, makers: 60_000, owed: 60_000, ruken: 50_000, fees: 10_000, costs: 0 };
  const none = { turned: 0, earlier: 0, aside: 0, split: 0, freed: 0, onward: 0, brought: 0, again: 0, fixed: 0 };
  const year: MoneySpan = { ...none, from: "2026-01", to: "2026-12", percent: 30, in: 21_460_000, memberships: 12_160_000, extras: 9_300_000, sold: 18_600, back: 60_000, disputed: 499, makers: 11_500_000, owed: 11_500_000, ruken: 8_300_000, fees: 1_580_000, costs: 20_000,
    paid: 9_631_000, still: 1_869_000 };
  const view: MoneyView = { spans: [november, december, year] };
  const only = (span: MoneySpan): MoneyView => ({ spans: [span] });
  const row = (state: CloseRow["state"], day: string | null = null): CloseRow => ({ month: "2026-11", state, day });

  const onagain = async () => {}, now = Date.parse("2026-12-10T18:00:00Z");
  const matches: MonthSeen = { oursCents: 1_809_000, theirsCents: 1_809_000, waitingCents: 0, waitingBackCents: 0, goneCents: 0, backCents: 0, payouts: [] };
  /** Two payouts nobody can explain, and money that waits. */
  const unsure: MonthSeen = { ...matches, theirsCents: 1_627_274, waitingCents: 2_997, waitingBackCents: 999, goneCents: 186_225, backCents: 4_500,
    payouts: [{ id: "payout1", name: "Pixel Fern", own: false, cents: 186_200, did: "gone" }, { id: "payout2", name: null, own: true, cents: 4_500, did: "back" }] };
  const checked = (seen: MonthSeen, differences: NonNullable<ClosingMonth["check"]>["differences"] = []): NonNullable<ClosingMonth["check"]> => ({ ...seen, id: "check", at: "2026-12-10T17:48:00Z", differences });
  const closing: ClosingMonth = { month: "2026-11", state: "closed", books: { in: 3_397_788, owed: 1_809_000, keeps: 1_329_177, fees: 245_620 }, from: "2026-12-10", finalOn: null, statements: 0, stop: "unchecked", check: null, ask: null, by: null };
  const past: CloseView["past"] = [{ month: "2026-10", finalOn: "2026-11-10", by: { asked: "Noor", yes: "Ava", alone: false } }, { month: "2026-09", finalOn: "2026-10-12", by: { asked: "Ava", yes: "Ava", alone: true } }];
  const close = (month: Partial<ClosingMonth> | null, more: Partial<CloseView> = {}): CloseView => ({ now, month: month && { ...closing, ...month }, can: true, alone: false, past, ...more });
  const closed = close({ state: "final", stop: null, check: checked(matches), finalOn: "2026-12-10", statements: 212, by: { asked: "Noor", yes: "Ava", alone: false } });
  const ready = close({ stop: null, check: checked(matches) });
  const waits = (seat: AskSeat, seen = matches): Partial<ClosingMonth> => ({ stop: null, check: checked(seen), ask: { kind: "money_final", id: "ask", about: { id: "", name: null }, by: seat === "own" || seat === "alone" ? "Ava" : "Noor", mine: seat === "own" || seat === "alone", why: "It agrees with Coinflow.", at: "2026-12-10T17:50:00Z", seat, month: "2026-11", seen, books: closing.books } });

  const asks: QuestionsView = { now, can: true, most: 1000, n: 2, rows: [
    { id: "q1", name: "Mia", studio: "Pixel Fern", month: "November 2026", about: "Tax and payment fees · Moss Garden", says: "Why is this so much?\nIt was half of that in October.", askedAt: "2026-12-10T17:00:00Z", held: null, own: false, statement: { studio: "Pixel Fern", total: { says: "Pixel Fern's money", cents: "$588.40" },
      lines: [{ says: "Extras sold · 64 sales · Moss Garden", cents: "$640.00" }, { says: "Tax and payment fees · Moss Garden", cents: "−$40.00", asked: true }, { says: "Ruken keeps 30% · Moss Garden", more: "This is counted after tax and payment fees.", cents: "−$180.00" }, { says: "Tax and payment fees · Pond", cents: "−$3.10" }],
      people: [{ says: "Mia · 60%", cents: "$353.04" }, { says: "Leo · 40%", cents: "$235.36" }] } },
    { id: "q2", name: null, studio: "The Wonderfully Long Pixel Fern Workshop", month: "October 2026", about: "Someone who left · 10%", says: "W".repeat(120), askedAt: "2026-12-10T17:30:00Z", held: null, own: false, statement: { studio: "The Wonderfully Long Pixel Fern Workshop", lines: [], total: { says: "The Wonderfully Long Pixel Fern Workshop's money", cents: "$117,680,000.00" }, people: [{ says: "Someone who left · 10%", cents: "$11,768,000.00", asked: true }] } },
  ] };
</script>

<Story asChild name="RukenMoney last month"><RukenMoney {onback} {view} /></Story>
<Story asChild name="RukenMoney this month"><RukenMoney {onback} {view} sample={1} /></Story>
<Story asChild name="RukenMoney year"><RukenMoney {onback} {view} sample={2} /></Story>
<Story asChild name="RukenMoney waits to go final"><RukenMoney {onback} view={only({ ...november, state: "closed", finalOn: null, paidOn: null })} /></Story>
<Story asChild name="RukenMoney money for later"><RukenMoney {onback} view={only({ ...november, aside: 10_445, ruken: 1_318_732 })} /></Story>
<Story asChild name="RukenMoney money from before"><RukenMoney {onback} view={only({ ...november, split: 10_445, ruken: 1_339_622 })} /></Story>
<Story asChild name="RukenMoney put aside and given back"><RukenMoney {onback} view={only({ ...november, aside: 20_890, split: 1_910, freed: 10_445, ruken: 1_320_642 })} /></Story>
<Story asChild name="RukenMoney everything that can happen"><RukenMoney {onback} view={only({ ...november, turned: 499, earlier: 999, again: 999, fixed: -25, ruken: 1_328_702 })} /></Story>
<Story asChild name="RukenMoney pool that goes on"><RukenMoney {onback} view={only({ ...november, onward: 47_000, brought: 1_200, owed: 1_763_200 })} /></Story>
<Story asChild name="RukenMoney a month that lost money"><RukenMoney {onback} view={only({ ...december, paidOn: null, in: 0, memberships: 0, extras: 0, sold: 0, back: 999, makers: -470, owed: -470, ruken: -529, fees: -59, costs: 59 })} /></Story>
<Story asChild name="RukenMoney nothing yet"><RukenMoney {onback} view={{ spans: [] }} /></Story>
<Story asChild name="RukenMoney month to close"><RukenMoney {onback} {view} close={row("due", "2026-12-10")} /></Story>
<Story asChild name="RukenMoney month waits for your yes"><RukenMoney {onback} {view} close={row("yours")} /></Story>
<Story asChild name="RukenMoney month waits for a yes"><RukenMoney {onback} {view} close={row("waits")} /></Story>
<Story asChild name="RukenMoney month too early to close"><RukenMoney {onback} {view} close={row("early", "2026-12-10")} /></Story>
<Story asChild name="RukenMoney month closed"><RukenMoney {onback} {view} close={row("final", "2026-12-10")} /></Story>

<Story asChild name="MonthClose not checked"><MonthClose {onback} {onagain} view={close({})} /></Story>
<Story asChild name="MonthClose checking"><MonthClose {onback} {onagain} view={close({})} sample={{ saving: "check" }} /></Story>
<Story asChild name="MonthClose Coinflow is down"><MonthClose {onback} {onagain} view={close({})} sample={{ says: "Couldn't reach Coinflow. Try again." }} /></Story>
<Story asChild name="MonthClose agrees"><MonthClose {onback} {onagain} view={ready} /></Story>
<Story asChild name="MonthClose agrees with payouts nobody can explain"><MonthClose {onback} {onagain} view={close({ stop: null, check: checked(unsure) })} /></Story>
<Story asChild name="MonthClose opened again"><MonthClose {onback} {onagain} view={close({ stop: null, check: checked({ ...unsure, payouts: null }) })} /></Story>
<Story asChild name="MonthClose differs"><MonthClose {onback} {onagain} view={close({ stop: "differs", check: checked({ ...matches, theirsCents: 1_759_000 }, [
  { what: "payment", id: "pay_1", ours: null, theirs: 999 }, { what: "refund", id: "ref_1", ours: 999, theirs: null }, { what: "dispute", id: "dis_1", ours: 499, theirs: 999 },
  { what: "late_payment", id: "pay_2", cents: 999 }, { what: "sending", id: "payout1", cents: 186_200 }, { what: "held", ours: 1_809_000, theirs: 1_759_000 }, { what: "more", count: 1_200 }]) })} /></Story>
<Story asChild name="MonthClose only waits"><MonthClose {onback} {onagain} view={close({ stop: "differs", check: checked(matches, [{ what: "sending", id: "payout1", cents: 186_200 }, { what: "late_refund", id: "pay_3", cents: 999 }]) })} /></Story>
<Story asChild name="MonthClose found more"><MonthClose {onback} {onagain} view={close({ stop: null, check: checked(unsure) })} sample={{ says: "This check found more that waits, or that we had to guess about. Read it, then close." }} /></Story>
<Story asChild name="MonthClose too early"><MonthClose {onback} {onagain} view={close({ stop: "early", check: checked(matches) }, { now: Date.parse("2026-12-08T18:00:00Z") })} /></Story>
<Story asChild name="MonthClose an earlier month first"><MonthClose {onback} {onagain} view={close({ stop: "earlier", check: checked(matches) })} /></Story>
<Story asChild name="MonthClose check too old"><MonthClose {onback} {onagain} view={close({ check: { ...checked(matches), at: "2026-12-08T17:48:00Z" } })} /></Story>
<Story asChild name="MonthClose books changed"><MonthClose {onback} {onagain} view={close({ stop: "moved", check: checked(matches) })} /></Story>
<Story asChild name="MonthClose asking"><MonthClose {onback} {onagain} view={ready} sample={{ asking: true }} /></Story>
<Story asChild name="MonthClose asking alone"><MonthClose {onback} {onagain} view={{ ...ready, alone: true }} sample={{ asking: true }} /></Story>
<Story asChild name="MonthClose sending the ask"><MonthClose {onback} {onagain} view={ready} sample={{ asking: true, saving: "final" }} /></Story>
<Story asChild name="MonthClose waits for your yes"><MonthClose {onback} {onagain} view={close(waits("second", unsure))} /></Story>
<Story asChild name="MonthClose waits for someone else"><MonthClose {onback} {onagain} view={close(waits("own"))} /></Story>
<Story asChild name="MonthClose waits and you can only read"><MonthClose {onback} {onagain} view={close(waits("job"), { can: false })} /></Story>
<Story asChild name="MonthClose waits on an old check"><MonthClose {onback} {onagain} view={close({ ...waits("second"), stop: "unchecked" })} /></Story>
<Story asChild name="Desk a month to close"><Desk view={{ name: "Ava", job: "owner", firstWeek: false, ticked: false, unreported: null, rooms: [] }} desk={{ now, rows: [], asks: [waits("second", unsure).ask!], rest: null, away: null, watch: null, solo: false }} /></Story>
<Story asChild name="MonthClose alone"><MonthClose {onback} {onagain} view={close(waits("alone", unsure), { alone: true })} /></Story>
<Story asChild name="MonthClose read only"><MonthClose {onback} {onagain} view={close({ stop: null, check: checked(matches) }, { can: false })} /></Story>
<Story asChild name="MonthClose closed"><MonthClose {onback} {onagain} view={closed} /></Story>
<Story asChild name="MonthClose saving the books"><MonthClose {onback} {onagain} view={closed} sample={{ saving: "file" }} /></Story>
<Story asChild name="MonthClose books not saved"><MonthClose {onback} {onagain} view={closed} sample={{ says: "The file didn't arrive. Try again." }} /></Story>
<Story asChild name="MonthClose still open"><MonthClose {onback} {onagain} view={close({ state: "open", stop: "open" })} /></Story>
<Story asChild name="MonthClose no month yet"><MonthClose {onback} {onagain} view={close(null, { past: [] })} /></Story>
<Story asChild name="RukenMoney questions to answer"><RukenMoney {onback} {view} close={row("final", "2026-12-10")} questions={3} /></Story>
<Story asChild name="RukenMoney no questions"><RukenMoney {onback} {view} questions={0} /></Story>
<Story asChild name="MoneyQuestions"><MoneyQuestions {onback} {onagain} view={asks} /></Story>
<Story asChild name="MoneyQuestions one is your own"><MoneyQuestions {onback} {onagain} view={{ ...asks, n: 1, rows: [{ ...asks.rows[0]!, own: true }] }} /></Story>
<Story asChild name="MoneyQuestions about held money"><MoneyQuestions {onback} {onagain} view={{ ...asks, n: 1, rows: [{ ...asks.rows[0]!, studio: null, about: "Held money", says: "Which plays?", held: "$412.00 · Some of these plays look like one person with many accounts." }] }} /></Story>
<Story asChild name="MoneyQuestions read only"><MoneyQuestions {onback} {onagain} view={{ ...asks, can: false }} /></Story>
<Story asChild name="MoneyQuestions sending"><MoneyQuestions {onback} {onagain} view={asks} sample={{ id: "q1", answer: "The tax was higher in two states.", saving: true }} /></Story>
<Story asChild name="MoneyQuestions no answer typed"><MoneyQuestions {onback} {onagain} view={asks} sample={{ id: "q1", says: "Write an answer first." }} /></Story>
<Story asChild name="MoneyQuestions none"><MoneyQuestions {onback} {onagain} view={{ ...asks, n: 0, rows: [] }} /></Story>
