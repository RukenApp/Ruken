<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { DidPage } from "../features/studio/studio.browser.ts";
  import type { Act } from "../features/studios/studios.browser.ts";
  import photo from "./clips/ladder/maker-photo.jpg";

  const { Story } = defineMeta({ title: "Studio/What the team did" });
  // The longest a name can be, with no space to break at.
  const long = "Themossyfrogsandlanternsstudioofthenorth";
  const now = Date.UTC(2026, 11, 28, 18);
  const mia = { name: "Mia", me: true, photo },
    leo = { name: "Leo", me: false, photo: null };
  const act = (id: number, hours: number, more: Partial<Act> = {}) => {
    const at = new Date(now - hours * 3_600_000);
    return {
      at,
      act: { id, at, by: leo, what: "follow" as const, on: true, about: "Twackle", href: "/@twacklepif", ...more },
      change: null,
    };
  };
  const change = {
    at: new Date(now - 30 * 3_600_000),
    act: null,
    change: {
      id: 4,
      at: new Date(now - 30 * 3_600_000),
      by: mia,
      helper: null,
      game: { slug: "floor-fifty", name: "Floor Fifty", there: true },
      what: "about" as const,
      subjectId: null,
      subject: null,
      before: "Up.",
      after: "Up and up.",
      okBy: null,
      checked: true,
      waits: false,
      undone: false,
      undid: null,
      isUndo: false,
      undo: null,
    },
  };
  const rows = [
    act(9, 1),
    act(8, 2, { by: mia, what: "like", about: "Moss Runner", href: "/g/moss-runner" }),
    act(7, 26, { on: false, about: "Sam", href: null }),
    change,
    act(6, 80, { by: null, what: "save", about: long, href: null }),
  ];
  const did = { name: "Pixel Fern", as: "a".repeat(24), now, zone: "America/Chicago" };
</script>

<Story asChild name="what the team did"><DidPage {...did} list={{ rows, more: "6.4" }} /></Story>
<Story asChild name="what the team did, with nothing yet"><DidPage {...did} list={{ rows: [], more: null }} /></Story>
