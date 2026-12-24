<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { SetUp, type SetUpView, type SwitchAsk, type SwitchRow } from "../features/staff/staff.browser.ts";
  import { pickMoneyWords } from "../lib/words/money/index.ts";
  import { pickSiteWords } from "../lib/words/site/index.ts";
  import { pickStoreWords } from "../lib/words/store/index.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const onback = () => {}, onagain = async () => {}, closed = { ...pickSiteWords("en").closed, buying: pickStoreWords("en").paused, payouts: pickMoneyWords("en").page.paused }, checkedAt = Date.parse("2026-12-17T18:00Z");
  const names = ["sign_ups", "buying", "payouts", "new_games", "ai_game_check", "ai_send_back", "ai_auto_hide"] as const;
  const off = { at: "2026-12-17T16:10Z", by: "Theo", why: "Too much at once" }, switches: SwitchRow[] = names.map(name => ({ name, off: null }));
  const stopped = (...which: SwitchRow["name"][]) => switches.map(row => which.includes(row.name) ? { ...row, off } : row);
  const ask: SwitchAsk = { id: "s".repeat(24), kind: "sign_ups", about: { id: "", name: null }, by: "Theo", mine: false, why: "It is quiet again.", at: "2026-12-17T17:40Z", seat: "second" };
  const view: SetUpView = { switches, asks: [], sells: true, solo: false, up: { checkedAt, services: { site: "working", database: "working", decisions: "resting", writer: "resting", pictures: "unchecked", links: "rules" } } };
  const down: SetUpView = { ...view, up: { checkedAt, services: { ...view.up.services, database: "down", decisions: "practice", writer: "practice" } } };
</script>

<Story asChild name="SetUp up now"><SetUp {closed} {onback} {onagain} {view} /></Story>
<Story asChild name="SetUp database down"><SetUp {closed} {onback} {onagain} view={down} /></Story>
<Story asChild name="SetUp checking"><SetUp {closed} {onback} {onagain} {view} sample={{ checking: true }} /></Story>
<Story asChild name="SetUp some off"><SetUp {closed} {onback} {onagain} view={{ ...view, switches: stopped("sign_ups", "ai_game_check") }} /></Story>
<Story asChild name="SetUp left staff"><SetUp {closed} {onback} {onagain} view={{ ...view, switches: switches.map(row => row.name === "ai_auto_hide" ? { ...row, off: { ...off, by: null } } : row) }} /></Story>
<Story asChild name="SetUp turning off"><SetUp {closed} {onback} {onagain} {view} sample={{ asking: "sign_ups", reason: "flood" }} /></Story>
<Story asChild name="SetUp turning off no reason"><SetUp {closed} {onback} {onagain} {view} sample={{ asking: "new_games" }} /></Story>
<Story asChild name="SetUp turning off other"><SetUp {closed} {onback} {onagain} {view} sample={{ asking: "ai_send_back", reason: "other", typed: "It sent back a good game." }} /></Story>
<Story asChild name="SetUp turning off saving"><SetUp {closed} {onback} {onagain} {view} sample={{ asking: "ai_auto_hide", reason: "broken", saving: true }} /></Story>
<Story asChild name="SetUp turning off failed"><SetUp {closed} {onback} {onagain} {view} sample={{ asking: "ai_game_check", reason: "broken", says: "Something went wrong on our side. Try again." }} /></Story>
<Story asChild name="SetUp turning on"><SetUp {closed} {onback} {onagain} view={{ ...view, switches: stopped("ai_game_check") }} sample={{ asking: "ai_game_check" }} /></Story>
<Story asChild name="SetUp asking for a second yes"><SetUp {closed} {onback} {onagain} view={{ ...view, switches: stopped("sign_ups") }} sample={{ asking: "sign_ups", typed: "It is quiet again." }} /></Story>
<Story asChild name="SetUp asking with no why"><SetUp {closed} {onback} {onagain} view={{ ...view, switches: stopped("sign_ups") }} sample={{ asking: "sign_ups", says: "Say why first." }} /></Story>
<Story asChild name="SetUp asked"><SetUp {closed} {onback} {onagain} view={{ ...view, switches: stopped("sign_ups"), asks: [{ ...ask, mine: true, seat: "own" }] }} /></Story>
<Story asChild name="SetUp second yes"><SetUp {closed} {onback} {onagain} view={{ ...view, switches: stopped("sign_ups"), asks: [ask] }} /></Story>
<Story asChild name="SetUp two asks"><SetUp {closed} {onback} {onagain} view={{ ...view, switches: stopped("sign_ups", "buying"), asks: [ask, { ...ask, id: "b".repeat(24), kind: "buying", why: "Refunds are fixed." }] }} /></Story>
<Story asChild name="SetUp turning off buying"><SetUp {closed} {onback} {onagain} {view} sample={{ asking: "buying", reason: "broken" }} /></Story>
<Story asChild name="SetUp turning off payouts"><SetUp {closed} {onback} {onagain} {view} sample={{ asking: "payouts", reason: "broken" }} /></Story>
<Story asChild name="SetUp payouts waits for a yes"><SetUp {closed} {onback} {onagain} view={{ ...view, switches: stopped("payouts"), asks: [{ ...ask, kind: "payouts", why: "Coinflow answers again." }] }} /></Story>
<Story asChild name="SetUp nobody is paid yet"><SetUp {closed} {onback} {onagain} view={{ ...view, switches: switches.filter(({ name }) => name !== "payouts") }} /></Story>
<Story asChild name="SetUp nothing sold yet"><SetUp {closed} {onback} {onagain} view={{ ...view, sells: false }} /></Story>
<Story asChild name="SetUp alone"><SetUp {closed} {onback} {onagain} view={{ ...view, solo: true, switches: stopped("sign_ups"), asks: [{ ...ask, mine: true, seat: "alone" }] }} /></Story>
<Story asChild name="SetUp turned off"><SetUp {closed} {onback} {onagain} view={{ ...view, switches: stopped("new_games") }} sample={{ said: "Off: New games. It's in the record." }} /></Story>
