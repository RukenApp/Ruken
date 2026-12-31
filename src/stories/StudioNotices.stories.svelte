<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import type { NoticeChoices } from "../features/notices/notices.browser.ts";
  import { NoticesPage, StudioHome } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Studio/Notices" });
  const page = { visit: () => undefined };
  const on = {
    help: true,
    reports: true,
    checks: true,
    oks: true,
    playtesters: true,
    reviews: true,
    sales: true,
    team: true,
    talks: false,
  };
  const all: NoticeChoices = {
    on,
    offered: ["help", "reports", "checks", "oks", "playtesters", "reviews", "sales", "team", "talks"],
    email: "mi•••@example.com",
  };
  const alone: NoticeChoices = { ...all, offered: ["help", "reports", "checks", "playtesters", "reviews", "talks"] };
</script>

<Story asChild name="What we tell you about"><NoticesPage {...page} choices={all} /></Story>
<Story asChild name="What we tell you about, on your own"><NoticesPage {...page} choices={alone} /></Story>
<Story asChild name="What we tell you about, saving and not saved">
  <NoticesPage {...page} choices={all} initial={{ help: "saving", reviews: "failed" }} />
</Story>
<Story asChild name="What we tell you about, with a long email">
  <NoticesPage {...page} choices={{ ...all, email: "th•••@themossyfrogsandlanternsstudioofthenorth.example.com" }} />
</Story>
<Story asChild name="What we tell you about, with no email">
  <NoticesPage {...page} choices={{ ...all, email: null }} />
</Story>
<Story asChild name="StudioHome with the way there">
  <StudioHome
    {...page}
    count={3}
    name="Mia"
    notices={{ title: "What we tell you about", line: "Pick what we email you" }}
  />
</Story>
