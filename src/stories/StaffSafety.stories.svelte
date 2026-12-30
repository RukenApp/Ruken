<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import {
    Appeals,
    Safety,
    type BanAsk,
    type LookRow,
    type LookView,
    type SafetyRow,
    type SafetyView,
  } from "../features/staff/staff.browser.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const long = "Bartholomew Featherstonehaugh-Cholmondeley";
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
  const row = (letter: string, name: string, more: Partial<SafetyRow> = {}): SafetyRow => ({
    id: "h" + letter,
    account: letter.repeat(24),
    name,
    reason: "scam",
    at: "2026-12-16T10:00Z",
    until: "2026-12-23T10:00Z",
    by: "Theo",
    lifted: null,
    yes: null,
    ...more,
  });
  const view: SafetyView = {
    now: Date.parse("2026-12-17T18:00Z"),
    you: "Ava",
    asks: [
      ask,
      {
        ...ask,
        id: "l".repeat(24),
        about: { id: "e".repeat(24), name: long },
        by: "Ava",
        mine: true,
        reason: "threats",
        why: "Said where someone lives.",
        seat: "own",
      },
    ],
    held: [
      row("a", "Dana Marsh", { reason: "harassment" }),
      row("b", long, { by: null, until: "2027-01-13T10:00Z" }),
      row("c", "Marsh Co.", {
        until: null,
        reason: "fraud",
        yes: { why: "Three stolen cards.", by: "Sam", alone: false },
      }),
    ],
    ended: [
      row("d", "Pebble", { until: "2026-12-17T10:00Z" }),
      row("f", "Fern", { lifted: { by: "Sam", at: "2026-12-17T10:00Z" } }),
    ],
  };
  const look = (letter: string, kind: LookRow["kind"], name: string | null, more: Partial<LookRow> = {}): LookRow => ({
    id: letter.repeat(24),
    kind,
    who: { id: letter.repeat(24), name },
    handle: null,
    says: "It was a joke between friends.",
    at: "2026-12-17T10:00Z",
    reason: "hateful",
    note: null,
    shown: null,
    first: { names: ["Theo"], at: "2026-12-16T10:00Z" },
    seat: "second",
    ...more,
  });
  const looks: LookView = {
    now: Date.parse("2026-12-17T18:00Z"),
    rows: [
      look("m", "hold", "Dana Marsh", { strike: true, note: "Said it to three people.", shown: "2026-12-23T10:00Z" }),
      look("n", "page", long, {
        handle: "marsh-co",
        reason: "copied",
        note: "The logo is someone else's.",
        says: "I drew every picture on my page, and I can send you the drawings.",
      }),
      look("o", "photo", "Fern", { reason: "copied" }),
      look("p", "link", "Pebble", {
        reason: "scam",
        shown: "My shop\nhttps://shop.example/a-very-long-address-that-has-to-wrap-somewhere",
      }),
      look("s", "game", "Frog Friends", { reason: "It copies another game's art.", shown: "Soup Day" }),
      look("q", "reply", null, {
        reason: "other",
        shown: "Under the mat.",
        seat: "first",
        first: { names: ["Ava"], at: "2026-12-16T10:00Z" },
      }),
    ],
  };
  const banned: LookView = {
    ...looks,
    rows: [
      look("r", "hold", "Marsh Co.", {
        reason: "fraud",
        note: "Three stolen cards.",
        seat: "alone",
        first: { names: ["Ava", "Sam"], at: "2026-12-16T10:00Z" },
      }),
    ],
  };
  const strikes: LookView = {
    ...looks,
    rows: [
      look("t", "strike", "Dana Marsh", { note: "Said it to three people.", shown: "2026-12-10T10:00Z" }),
      look("u", "strike", "Pebble", { reason: "scam" }),
    ],
  };
  const none: SafetyView = { ...view, asks: [], held: [], ended: [] };
</script>

<Story asChild name="Safety ready"><Safety onback={() => {}} {view} /></Story>
<Story asChild name="Safety nothing asked"><Safety onback={() => {}} view={{ ...view, asks: [] }} /></Story>
<Story asChild name="Safety done alone">
  <Safety
    onback={() => {}}
    view={{
      ...none,
      held: [
        row("c", "Marsh Co.", {
          until: null,
          reason: "fraud",
          by: "Ava",
          yes: { why: "Three stolen cards.", by: "Ava", alone: true },
        }),
      ],
    }}
  />
</Story>
<Story asChild name="Safety ended">
  <Safety onback={() => {}} view={{ ...view, asks: [] }} sample={{ ended: true }} />
</Story>
<Story asChild name="Safety empty"><Safety onback={() => {}} view={none} /></Story>
<Story asChild name="Safety answering">
  <Safety onback={() => {}} {view} sample={{ answer: { answer: "yes" } }} />
</Story>
<Story asChild name="Safety saying no"><Safety onback={() => {}} {view} sample={{ answer: { answer: "no" } }} /></Story>
<Story asChild name="Safety with asks to look again">
  <Safety onback={() => {}} {view} again={{ n: 2, others: 1 }} />
</Story>

<Story asChild name="Appeals ready"><Appeals onback={() => {}} view={looks} /></Story>
<Story asChild name="Appeals alone"><Appeals onback={() => {}} view={banned} /></Story>
<Story asChild name="Appeals about strikes">
  <Appeals onback={() => {}} view={strikes} sample={{ go: "change" }} />
</Story>
<Story asChild name="Appeals about the rest">
  <Appeals
    onback={() => {}}
    view={{
      ...looks,
      rows: [
        strikes.rows[1]!,
        look("v", "review", "Pebble", { shown: "Way too hard." }),
        look("w", "page", "Marsh Co.", { handle: "marsh-co", wasOff: true }),
        look("x", "game", "Frog Friends", { shown: "Soup Day", wasOff: true }),
        look("y", "name", "Player 4821", {
          reason: "scam",
          shown: "Free Coins Here",
          says: "It's what my friends call me.",
        }),
      ],
    }}
  />
</Story>
<Story asChild name="Appeals changing a game">
  <Appeals
    onback={() => {}}
    view={{ ...looks, rows: looks.rows.filter(({ kind }) => kind === "game") }}
    sample={{ go: "change" }}
  />
</Story>
<Story asChild name="Appeals empty"><Appeals onback={() => {}} view={{ ...looks, rows: [] }} /></Story>
<Story asChild name="Appeals changing"><Appeals onback={() => {}} view={looks} sample={{ go: "change" }} /></Story>
<Story asChild name="Appeals keeping">
  <Appeals onback={() => {}} view={looks} sample={{ go: "keep", typed: "It breaks our rules.", saving: true }} />
</Story>
<Story asChild name="Appeals changing alone">
  <Appeals onback={() => {}} view={banned} sample={{ go: "change", says: "Say why first." }} />
</Story>
