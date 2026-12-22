<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { AccountPage, type AccountView, type Details } from "../features/staff/staff.browser.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const now = Date.parse("2026-12-17T18:00Z");
  const view: AccountView = {
    now, id: "a".repeat(24), name: "Dana Marsh", handle: "danamarsh", since: "2026-03-04T12:00Z", state: "maker", reported: true,
    own: false, solo: false, law: false, page: "up", decide: "/staff/reports", everyones: true,
    games: [{ id: "one", name: "Bog Bash", state: "live", href: "#game" }, { id: "two", name: "Bog Bash Uncensored", state: "sent_back", href: null }],
    reports: [{ kind: "game", count: 14 }, { kind: "page", count: 1 }],
    happened: [{ id: "l2", action: "account.note", by: "Theo", at: "2026-12-16T10:00Z" }, { id: "l1", action: "account.strike", by: null, at: "2026-11-02T10:00Z" }],
    notes: [{ id: "n1", words: "Answered fast last time we wrote. Probably didn't know the ad tool was in 2.3.", by: "Theo", at: "2026-12-16T10:00Z" }],
  };
  const fresh: AccountView = { ...view, name: "Pebble", handle: null, state: "member", reported: false, page: null, decide: null, everyones: false,
    games: [], reports: [], happened: [], notes: [] };
  const long: AccountView = { ...view, name: "Bartholomew Featherstonehaugh-Cholmondeley", handle: "bartholomew-featherstonehaugh", state: "gone", page: "down",
    notes: [{ id: "n1", words: "Averyveryveryveryveryverylongwordwithnospaceinitatallthatmustnotspill\nand a second line.", by: null, at: "2026-12-16T10:00Z" }] };
  const details: Details = { phone: "+1 512 555 0142", places: [
    { id: "s1", device: "phone", place: "AUSTIN, TX", at: "2026-12-17T16:00Z" }, { id: "s2", device: "computer", place: "", at: "2026-12-10T16:00Z" },
  ] };
</script>

<Story asChild name="AccountPage ready"><AccountPage onback={() => {}} {view} /></Story>
<Story asChild name="AccountPage new"><AccountPage onback={() => {}} view={fresh} /></Story>
<Story asChild name="AccountPage long"><AccountPage onback={() => {}} view={long} /></Story>
<Story asChild name="AccountPage own"><AccountPage onback={() => {}} view={{ ...view, name: "Ava", handle: "ava", state: "staff", own: true }} /></Story>
<Story asChild name="AccountPage own solo"><AccountPage onback={() => {}} view={{ ...view, name: "Ava", handle: "ava", state: "staff", own: true, solo: true }} /></Story>
<Story asChild name="WhyGate asking"><AccountPage onback={() => {}} {view} why={{ phase: "asking" }} /></Story>
<Story asChild name="WhyGate picked"><AccountPage onback={() => {}} view={{ ...view, law: true }} why={{ phase: "asking", why: "report" }} /></Story>
<Story asChild name="WhyGate open"><AccountPage onback={() => {}} {view} why={{ phase: "open", why: "report", details }} /></Story>
<Story asChild name="WhyGate open nowhere"><AccountPage onback={() => {}} {view} why={{ phase: "open", why: "help", details: { ...details, places: [] } }} /></Story>
<Story asChild name="WhyGate failed"><AccountPage onback={() => {}} {view} why={{ phase: "failed", why: "report" }} /></Story>
<Story asChild name="StaffNote asking"><AccountPage onback={() => {}} {view} note={{ phase: "asking", typed: "Wrote to Dana about the ads." }} /></Story>
<Story asChild name="StaffNote empty"><AccountPage onback={() => {}} {view} note={{ phase: "failed" }} /></Story>
<Story asChild name="StaffNote saving"><AccountPage onback={() => {}} {view} note={{ phase: "saving", typed: "Wrote to Dana about the ads." }} /></Story>
<Story asChild name="StaffNote failed"><AccountPage onback={() => {}} {view} note={{ phase: "failed", typed: "Wrote to Dana about the ads." }} /></Story>
<Story asChild name="StaffNote done"><AccountPage onback={() => {}} {view} note={{ phase: "done" }} /></Story>
