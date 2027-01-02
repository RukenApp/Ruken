<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import {
    CashOut,
    Desk,
    RukenMoney,
    type AskSeat,
    type CashOutAsk,
    type CashOutView,
    type PastCashOut,
    type WayAsk,
  } from "../features/staff/staff.browser.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const onback = () => {},
    onagain = async () => {},
    now = Date.parse("2026-12-10T18:00:00Z"),
    at = "2026-12-10T17:00:00Z";
  const bank = { id: "bank", kind: "bank", last4: "7781" } as const,
    wallet = { id: "wallet", kind: "usdc", last4: "eAed" } as const;
  const sum: CashOutView["sum"] = {
    kept: 1_842_027,
    lost: 0,
    owing: 0,
    drawn: 1_000_000,
    costs: 60_000,
    back: 40_000,
    fees: 125,
    less: 0,
    ready: 741_902,
    short: 0,
    owed: 1_893_114,
    later: 10_445,
  };
  const cash = (more: Partial<CashOutView> = {}): CashOutView => ({
    now,
    can: true,
    alone: false,
    owner: false,
    off: false,
    sum,
    open: false,
    holds: null,
    odd: [],
    places: [bank],
    ask: null,
    ways: [],
    no: null,
    lost: [],
    before: [],
    ...more,
  });
  const by = (seat: AskSeat) => ({
    by: seat === "own" || seat === "alone" ? "Ava" : "Noor",
    mine: seat === "own" || seat === "alone",
    seat,
    at,
    about: { id: "", name: null },
  });
  const asked = (seat: AskSeat, more: Partial<CashOutAsk> = {}): CashOutAsk => ({
    kind: "money_cash_out",
    id: "ask",
    why: "Ruken's own share.",
    code: true,
    cents: 500_000,
    way: bank,
    ...by(seat),
    ...more,
  });
  const place = (seat: AskSeat, more: Partial<WayAsk> = {}): WayAsk => ({
    kind: "money_way",
    id: "way",
    why: "Where Ruken's money goes.",
    way: wallet,
    address: ["second", "alone", "own"].includes(seat) ? "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed" : null,
    ...by(seat),
    ...more,
  });
  const past = (state: PastCashOut["state"], more: Partial<PastCashOut> = {}): PastCashOut => ({
    id: state,
    cents: 500_000,
    at,
    state,
    reason: null,
    why: null,
    way: bank,
    fee: null,
    by: "Noor",
    yes: "Ava",
    alone: false,
    ...more,
  });
  const paid = past("paid", { id: "older", cents: 1_000_000, at: "2026-11-12T17:00:00Z", fee: 25 });
  const typed = { asking: "ask", amount: "5000", to: "bank", code: "123456" } as const,
    moves = { asking: "way", kind: "usdc", address: "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed" } as const;
  const home = {
      name: "Ava",
      photo: null,
      job: "owner" as const,
      firstWeek: false,
      ticked: false,
      unreported: null,
      rooms: [],
    },
    desk = { now, rows: [], rest: null, away: null, watch: null, solo: false };
</script>

<Story asChild name="CashOut ready"><CashOut {onback} {onagain} view={cash({ before: [paid] })} /></Story>
<Story asChild name="CashOut the owner">
  <CashOut {onback} {onagain} view={cash({ owner: true, places: [bank, wallet], before: [paid] })} />
</Story>
<Story asChild name="CashOut alone"><CashOut {onback} {onagain} view={cash({ owner: true, alone: true })} /></Story>
<Story asChild name="CashOut read only">
  <CashOut {onback} {onagain} view={cash({ can: false, before: [paid] })} />
</Story>
<Story asChild name="CashOut more than is ready">
  <CashOut {onback} {onagain} view={cash()} sample={{ amount: "9000", says: "Only $7,419.02 is ready." }} />
</Story>
<Story asChild name="CashOut asking"><CashOut {onback} {onagain} view={cash()} sample={typed} /></Story>
<Story asChild name="CashOut asking alone">
  <CashOut {onback} {onagain} view={cash({ owner: true, alone: true })} sample={typed} />
</Story>
<Story asChild name="CashOut wrong numbers">
  <CashOut {onback} {onagain} view={cash()} sample={{ ...typed, code: "", problem: "wrong" }} />
</Story>
<Story asChild name="CashOut sending the ask">
  <CashOut {onback} {onagain} view={cash()} sample={{ ...typed, saving: "ask" }} />
</Story>
<Story asChild name="CashOut asked">
  <CashOut {onback} {onagain} view={cash({ open: true, ask: asked("own") })} />
</Story>
<Story asChild name="CashOut waits for your yes">
  <CashOut {onback} {onagain} view={cash({ open: true, ask: asked("second") })} />
</Story>
<Story asChild name="CashOut somebody said no">
  <CashOut {onback} {onagain} view={cash({ no: { by: "Ava", why: "The servers are due on Friday." } })} />
</Story>
<Story asChild name="CashOut goes out next">
  <CashOut {onback} {onagain} view={cash({ open: true, before: [past("next"), paid] })} />
</Story>
<Story asChild name="CashOut stopping it">
  <CashOut
    {onback}
    {onagain}
    view={cash({ open: true, before: [past("next"), paid] })}
    sample={{ asking: "stop", why: "The servers are due on Friday." }}
  />
</Story>
<Story asChild name="CashOut stopped">
  <CashOut
    {onback}
    {onagain}
    view={cash({ before: [past("stopped", { why: "The servers are due on Friday." }), paid] })}
  />
</Story>
<Story asChild name="CashOut won't go, less is ready">
  <CashOut
    {onback}
    {onagain}
    view={cash({
      open: true,
      holds: "less",
      sum: { ...sum, lost: 300_000, ready: 441_902 },
      before: [past("next"), paid],
    })}
  />
</Story>
<Story asChild name="CashOut won't go, another place">
  <CashOut {onback} {onagain} view={cash({ open: true, holds: "way", before: [past("next"), paid] })} />
</Story>
<Story asChild name="CashOut waits for an answer about another payout">
  <CashOut
    {onback}
    {onagain}
    view={cash({
      open: true,
      holds: "odd",
      odd: [
        { id: "pay", own: false },
        { id: "older", own: true },
      ],
      before: [past("next"), paid],
    })}
  />
</Story>
<Story asChild name="CashOut goes out next while payouts are off">
  <CashOut {onback} {onagain} view={cash({ off: true, open: true, before: [past("next")] })} />
</Story>
<Story asChild name="CashOut on its way">
  <CashOut {onback} {onagain} view={cash({ before: [past("gone"), paid] })} />
</Story>
<Story asChild name="CashOut didn't go">
  <CashOut {onback} {onagain} view={cash({ before: [past("failed", { reason: "bank" }), paid] })} />
</Story>
<Story asChild name="CashOut came back">
  <CashOut {onback} {onagain} view={cash({ before: [past("returned"), past("paid", { way: wallet, fee: 25 })] })} />
</Story>
<Story asChild name="CashOut less was ready">
  <CashOut
    {onback}
    {onagain}
    view={cash({ before: [past("less"), past("way", { alone: true, by: null, yes: null })] })}
  />
</Story>
<Story asChild name="CashOut nothing ready">
  <CashOut
    {onback}
    {onagain}
    view={cash({
      sum: { ...sum, kept: 1_050_000, lost: 4_200, owing: 700, fees: 100, less: 0, ready: 0, short: 55_000 },
    })}
  />
</Story>
<Story asChild name="CashOut nowhere to go">
  <CashOut {onback} {onagain} view={cash({ owner: true, places: [] })} />
</Story>
<Story asChild name="CashOut nobody can explain it">
  <CashOut
    {onback}
    {onagain}
    view={cash({
      open: true,
      before: [past("gone")],
      lost: [
        {
          id: "payout",
          own: true,
          name: "Ruken",
          cents: 500_000,
          since: "2026-12-08T17:00:00Z",
          state: "asking-coinflow",
          reason: null,
          can: ["arrived", "not_sent", "came_back"],
          alone: false,
          ask: null,
          search: "none",
          held: false,
        },
      ],
    })}
  />
</Story>
<Story asChild name="CashOut picking a place">
  <CashOut {onback} {onagain} view={cash({ owner: true })} sample={{ asking: "way" }} />
</Story>
<Story asChild name="CashOut another wallet">
  <CashOut
    {onback}
    {onagain}
    view={cash({ owner: true, places: [bank, wallet], open: true, before: [past("next", { way: wallet })] })}
    sample={{ ...moves, code: "123456" }}
  />
</Story>
<Story asChild name="CashOut a wrong address">
  <CashOut
    {onback}
    {onagain}
    view={cash({ owner: true })}
    sample={{ ...moves, address: "0x5aAe", says: "That isn't a wallet address. Copy it again.", of: "way" }}
  />
</Story>
<Story asChild name="CashOut a new place asked">
  <CashOut {onback} {onagain} view={cash({ owner: true, ways: [place("own")] })} />
</Story>
<Story asChild name="CashOut a new place waits for your yes">
  <CashOut
    {onback}
    {onagain}
    view={cash({ ways: [place("second"), place("second", { id: "other", way: bank, address: null })] })}
  />
</Story>
<Story asChild name="CashOut a new place, read only">
  <CashOut {onback} {onagain} view={cash({ can: false, ways: [place("job")] })} />
</Story>
<Story asChild name="CashOut a wrong amount to keep back">
  <CashOut
    {onback}
    {onagain}
    view={cash({ owner: true })}
    sample={{ says: "Type an amount of money, like 600. It can be 0.", of: "keep" }}
  />
</Story>

<Story asChild name="RukenMoney cash-out ready">
  <RukenMoney {onback} view={{ spans: [] }} cashOut={{ ready: 741_902, ask: null }} />
</Story>
<Story asChild name="RukenMoney cash-out waits for your yes">
  <RukenMoney {onback} view={{ spans: [] }} cashOut={{ ready: 741_902, ask: "yours" }} />
</Story>
<Story asChild name="Desk a cash-out"><Desk view={{ ...home }} desk={{ ...desk, asks: [asked("second")] }} /></Story>
<Story asChild name="Desk a new place for Ruken's money">
  <Desk view={{ ...home }} desk={{ ...desk, asks: [place("second")] }} />
</Story>
