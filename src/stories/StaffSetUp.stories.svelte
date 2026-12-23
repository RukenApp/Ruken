<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { SetUp, type SetUpView } from "../features/staff/staff.browser.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const onback = () => {}, onagain = async () => {}, checkedAt = Date.parse("2026-12-17T18:00Z");
  const view: SetUpView = { up: { checkedAt, services: { site: "working", database: "working", decisions: "resting", writer: "resting", pictures: "resting", links: "rules" } } };
  const down: SetUpView = { up: { checkedAt, services: { ...view.up.services, database: "down", decisions: "practice", writer: "practice" } } };
</script>

<Story asChild name="SetUp up now"><SetUp {onback} {onagain} {view} /></Story>
<Story asChild name="SetUp database down"><SetUp {onback} {onagain} view={down} /></Story>
<Story asChild name="SetUp checking"><SetUp {onback} {onagain} {view} sample={{ checking: true }} /></Story>
