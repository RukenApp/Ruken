<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { PeopleList } from "../features/people/people.browser.ts";
  import AppShell from "../lib/ui/AppShell.svelte";

  const { Story } = defineMeta({ title: "People/PeopleList" });
  const List = await PeopleList();
  const visit = () => undefined;
  const actions = { onback: visit, onclose: visit, onlanguage: visit };
  const people = [
    { handle: "dex", name: "Dex", photo: null },
    { handle: "leaving", name: "Kip", photo: null },
    { handle: "averylongplayername", name: "TheLongestSingleWordPlayerNameInThisList", photo: null },
  ];
</script>

<Story asChild name="ready blocked">
  <AppShell><List {...actions} sample={{ state: "ready", kind: "block", people }} /></AppShell>
</Story>
<Story asChild name="ready muted">
  <AppShell>
    <List
      {...actions}
      sample={{ state: "ready", kind: "mute", people: [{ name: "Nora", handle: "nora", photo: null }] }}
    />
  </AppShell>
</Story>
<Story asChild name="ready restricted">
  <AppShell><List {...actions} sample={{ state: "ready", kind: "restrict", people }} /></AppShell>
</Story>
<Story asChild name="busy">
  <AppShell><List {...actions} sample={{ state: "ready", kind: "block", people, busy: people[2]!.handle }} /></AppShell>
</Story>
<Story asChild name="loading">
  <AppShell><List {...actions} sample={{ state: "loading", kind: "block", people: [] }} /></AppShell>
</Story>
<Story asChild name="empty">
  <AppShell><List {...actions} sample={{ state: "empty", kind: "block", people: [] }} /></AppShell>
</Story>
<Story asChild name="failed">
  <AppShell><List {...actions} sample={{ state: "failed", kind: "block", people: [] }} /></AppShell>
</Story>
<Story asChild name="more">
  <AppShell><List {...actions} sample={{ state: "more", kind: "block", people }} /></AppShell>
</Story>
<Story asChild name="more-failed">
  <AppShell><List {...actions} sample={{ state: "more-failed", kind: "block", people }} /></AppShell>
</Story>
