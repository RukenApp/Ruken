<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { Find, type FindView, type Found } from "../features/staff/staff.browser.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const view: FindView = {
    now: Date.parse("2026-12-17T18:00Z"),
    lately: [
      { id: "a".repeat(24), name: "Dana Marsh", at: "2026-12-17T16:00Z" },
      { id: "b".repeat(24), name: "Pebble", at: "2026-12-16T09:00Z" },
    ],
  };
  const since = "2026-03-04T12:00Z";
  const found: Found = {
    by: "words",
    people: [
      { id: "a".repeat(24), name: "Dana Marsh", handle: "danamarsh", since, state: "maker", reported: true },
      { id: "b".repeat(24), name: "Marshmallow", handle: null, since, state: "member", reported: false },
      {
        id: "c".repeat(24),
        name: "Bartholomew Marsh-Featherstonehaugh",
        handle: "bartholomew-marsh-the-3rd",
        since,
        state: "gone",
        reported: false,
      },
    ],
    games: [{ id: "g", name: "Marsh Runner", maker: "Dana Marsh", makerId: "a".repeat(24) }],
  };
  const phone: Found = { by: "phone", people: [found.people[0]!], games: [] };
  const none = { people: [], games: [] };
</script>

<Story asChild name="Find ready"><Find onback={() => {}} {view} /></Story>
<Story asChild name="Find new"><Find onback={() => {}} view={{ ...view, lately: [] }} /></Story>
<Story asChild name="Find results"><Find onback={() => {}} {view} sample={{ typed: "marsh", found }} /></Story>
<Story asChild name="Find by phone">
  <Find onback={() => {}} {view} sample={{ typed: "+1 512 555 0142", found: phone }} />
</Story>
<Story asChild name="Find empty">
  <Find onback={() => {}} {view} sample={{ typed: "marshh co", found: { by: "words", ...none } }} />
</Story>
<Story asChild name="Find no phone">
  <Find onback={() => {}} {view} sample={{ typed: "+1 512 555 0199", found: { by: "phone", ...none } }} />
</Story>
<Story asChild name="Find part of a number">
  <Find onback={() => {}} {view} sample={{ typed: "555-0199", found: { by: "phone", ...none } }} />
</Story>
<Story asChild name="Find few digits">
  <Find onback={() => {}} {view} sample={{ typed: "0199", found: { by: "words", ...none } }} />
</Story>
<Story asChild name="Find loading">
  <Find onback={() => {}} {view} sample={{ typed: "marsh", phase: "loading" }} />
</Story>
<Story asChild name="Find failed"><Find onback={() => {}} {view} sample={{ typed: "marsh", phase: "failed" }} /></Story>
<Story asChild name="Find limited"><Find onback={() => {}} {view} sample={{ typed: "marsh", phase: "nogo" }} /></Story>
