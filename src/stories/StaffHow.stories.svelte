<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { How, type HowView } from "../features/staff/staff.browser.ts";
  import { pickStaffWords } from "../lib/words/staff/index.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const {
      how: { first, harm },
    } = pickStaffWords("en"),
    steps = [...first.held.steps, ...harm.closed];
  const page = (slug: string, { title, steps }: { title: string; steps: readonly string[] }) => ({
    slug,
    title,
    body: steps.join("\n"),
    changed: null,
    suggestion: null,
  });
  const held = page("held", { ...first.held, steps }),
    next = [...steps.slice(1), "Not sure? Ask a Lead before you press anything."].join("\n");
  const pages = [
    page("to-check", first.games),
    { ...page("reports", first.reports), changed: { at: "2026-12-21T15:00Z", by: null } },
    { ...held, changed: { at: "2026-12-20T15:00Z", by: "Ava" }, suggestion: { id: "s", body: next } },
    page("in-danger", first.care),
    page("safety", first.safety),
    page("set-up", first.set_up),
  ];
  const view: HowView = { pages, open: "held", mayChange: true, mayDecide: true },
    lead = { ...view, mayDecide: false };
  const reads: HowView = {
    pages: pages.map(one => ({ ...one, suggestion: null })),
    open: "to-check",
    mayChange: false,
    mayDecide: false,
  };
  const with_ = (body: string): HowView => ({
    ...view,
    pages: pages.map(one => (one.slug === "held" ? { ...one, suggestion: { id: "s", body } } : one)),
  });
  const long = ["Ask", "Press".repeat(30)].join("\n");
</script>

<Story asChild name="How ready"><How onback={() => {}} {view} /></Story>
<Story asChild name="How to read"><How onback={() => {}} view={reads} /></Story>
<Story asChild name="How someone in danger"><How onback={() => {}} view={{ ...reads, open: "in-danger" }} /></Story>
<Story asChild name="How for a Lead"><How onback={() => {}} view={lead} /></Story>
<Story asChild name="How with a step to add">
  <How onback={() => {}} view={with_(held.body + "\nNot sure? Ask a Lead.")} />
</Story>
<Story asChild name="How with the steps moved">
  <How onback={() => {}} view={with_(steps.toReversed().join("\n"))} />
</Story>
<Story asChild name="How with a long word">
  <How
    onback={() => {}}
    view={{
      ...reads,
      pages: reads.pages.map(one => ({
        ...one,
        body: long,
        changed: { at: "2026-12-20T15:00Z", by: "Bartholomew Featherstonehaugh-Cholmondeley" },
      })),
    }}
  />
</Story>
<Story asChild name="How taking"><How onback={() => {}} {view} sample={{ saving: "take" }} /></Story>
<Story asChild name="How failed">
  <How onback={() => {}} {view} sample={{ says: "We couldn’t confirm your decision. Try again." }} />
</Story>
<Story asChild name="How taken">
  <How
    onback={() => {}}
    view={{ ...reads, open: "held", mayChange: true, mayDecide: true }}
    sample={{ said: "Changed. Everyone on staff sees it. It's in the record." }}
  />
</Story>
<Story asChild name="HowEdit ready"><How onback={() => {}} {view} sample={{ typed: held.body }} /></Story>
<Story asChild name="HowEdit empty"><How onback={() => {}} {view} sample={{ typed: "", empty: true }} /></Story>
<Story asChild name="HowEdit saving">
  <How onback={() => {}} {view} sample={{ typed: held.body, saving: "edit" }} />
</Story>
<Story asChild name="HowEdit changed meanwhile">
  <How onback={() => {}} {view} sample={{ typed: "Tell the owner first.", clash: true }} />
</Story>
