<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { Safety, type AskRow, type SafetyRow, type SafetyView } from "../features/staff/staff.browser.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const long = "Bartholomew Featherstonehaugh-Cholmondeley";
  const ask: AskRow = { id: "k".repeat(24), kind: "ban", about: { id: "a".repeat(24), name: "Dana Marsh" }, by: "Theo", mine: false, reason: "harassment",
    why: "They keep going after the same three people, on every new game.", at: "2026-12-17T10:00Z", seat: "second" };
  const row = (letter: string, name: string, more: Partial<SafetyRow> = {}): SafetyRow =>
    ({ id: "h" + letter, account: letter.repeat(24), name, reason: "scam", at: "2026-12-16T10:00Z", until: "2026-12-23T10:00Z", by: "Theo", lifted: null, yes: null, ...more });
  const view: SafetyView = { now: Date.parse("2026-12-17T18:00Z"), you: "Ava",
    asks: [ask, { ...ask, id: "l".repeat(24), about: { id: "e".repeat(24), name: long }, by: "Ava", mine: true, reason: "threats", why: "Said where someone lives.", seat: "own" }],
    held: [row("a", "Dana Marsh", { reason: "harassment" }), row("b", long, { by: null, until: "2027-01-13T10:00Z" }),
      row("c", "Marsh Co.", { until: null, reason: "fraud", yes: { why: "Three stolen cards.", by: "Sam", alone: false } })],
    ended: [row("d", "Pebble", { until: "2026-12-17T10:00Z" }), row("f", "Fern", { lifted: { by: "Sam", at: "2026-12-17T10:00Z" } })] };
  const none: SafetyView = { ...view, asks: [], held: [], ended: [] };
</script>

<Story asChild name="Safety ready"><Safety onback={() => {}} {view} /></Story>
<Story asChild name="Safety nothing asked"><Safety onback={() => {}} view={{ ...view, asks: [] }} /></Story>
<Story asChild name="Safety done alone"><Safety onback={() => {}} view={{ ...none, held: [row("c", "Marsh Co.", { until: null, reason: "fraud", by: "Ava", yes: { why: "Three stolen cards.", by: "Ava", alone: true } })] }} /></Story>
<Story asChild name="Safety ended"><Safety onback={() => {}} view={{ ...view, asks: [] }} sample={{ ended: true }} /></Story>
<Story asChild name="Safety empty"><Safety onback={() => {}} view={none} /></Story>
<Story asChild name="Safety answering"><Safety onback={() => {}} {view} sample={{ answer: { answer: "yes" } }} /></Story>
<Story asChild name="Safety saying no"><Safety onback={() => {}} {view} sample={{ answer: { answer: "no" } }} /></Story>
