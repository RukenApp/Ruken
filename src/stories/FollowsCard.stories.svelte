<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { FollowsCard } from "../features/profiles/profiles.browser.ts";
  import AppShell from "../lib/ui/AppShell.svelte";
  import photo from "./clips/ladder/maker-photo.jpg";

  const { Story } = defineMeta({ title: "Profiles/FollowsCard" });
  const props = {
    name: "Pixel Fern",
    handle: "pixelfern",
    counts: { followers: 210, following: 83 },
    initial: "followers" as const,
    viewerHandle: "mia",
    onclose: () => undefined,
    onlanguage: () => undefined,
  };
  const people = [
    { name: "TheLongestSingleWordPlayerNameInThisList", handle: "nora", photo, following: true },
    { name: "Lumi", handle: "lumi", photo: null, following: false },
    { name: "Mia", handle: "mia", photo: null, following: false },
  ];
  const signedOut = people.map(row => ({ ...row, following: null }));
</script>

<Story asChild name="loading"><AppShell><FollowsCard {...props} sample={{ state: "loading" }} /></AppShell></Story>
<Story asChild name="ready"><AppShell><FollowsCard {...props} sample={{ state: "ready", people }} /></AppShell></Story>
<Story asChild name="signed out">
  <AppShell><FollowsCard {...props} viewerHandle={null} sample={{ state: "ready", people: signedOut }} /></AppShell>
</Story>
<Story asChild name="empty followers">
  <AppShell><FollowsCard {...props} counts={{ followers: 0, following: 3 }} sample={{ state: "empty" }} /></AppShell>
</Story>
<Story asChild name="empty following">
  <AppShell>
    <FollowsCard {...props} initial="following" counts={{ followers: 3, following: 0 }} sample={{ state: "empty" }} />
  </AppShell>
</Story>
<Story asChild name="failed"><AppShell><FollowsCard {...props} sample={{ state: "failed" }} /></AppShell></Story>
<Story asChild name="more"><AppShell><FollowsCard {...props} sample={{ state: "more", people }} /></AppShell></Story>
<Story asChild name="more failed">
  <AppShell><FollowsCard {...props} sample={{ state: "more-failed", people }} /></AppShell>
</Story>
<Story asChild name="no match"><AppShell><FollowsCard {...props} sample={{ state: "no-match" }} /></AppShell></Story>
