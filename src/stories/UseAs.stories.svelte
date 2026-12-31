<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { DidPage } from "../features/studio/studio.browser.ts";
  import { outdatedCard, useAs, type Account, type Act } from "../features/studios/studios.browser.ts";
  import AppShell from "../lib/ui/AppShell.svelte";
  import MenuBar from "../lib/ui/MenuBar.svelte";
  import Toast from "../lib/ui/Toast.svelte";
  import { words } from "../lib/words/actions/en.ts";
  import photo from "./clips/ladder/maker-photo.jpg";

  const { default: UseAs } = await useAs(),
    { default: OutdatedCard } = await outdatedCard();
  const { Story } = defineMeta({ title: "Studio/Use Ruken as" });
  // The longest a name can be, with no space to break at.
  const long = "Themossyfrogsandlanternsstudioofthenorth";
  const accounts: Account[] = [
    { id: null, name: "Mia", photo: null, role: null, now: true, news: 1 },
    { id: "a".repeat(24), name: "Pixel Fern", photo, role: "owner", now: false, news: 2 },
    { id: "b".repeat(24), name: long, photo: null, role: "edit", now: false, news: 0 },
  ];
  const visit = () => undefined;
  const fern = { id: "a".repeat(24), name: "Pixel Fern", photo },
    longFern = { ...fern, name: long, photo: null };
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
  const did = { name: "Pixel Fern", as: fern.id, now, zone: "America/Chicago" };
</script>

<Story asChild name="the accounts"><UseAs open {visit} sample={{ accounts }} /></Story>
<Story asChild name="the accounts, beside the name">
  <UseAs open {visit} near={{ x: 420, y: 160 }} sample={{ accounts }} />
</Story>
<Story asChild name="the accounts, loading"><UseAs open {visit} sample={{}} /></Story>
<Story asChild name="the accounts that didn't load"><UseAs open {visit} sample={{ failed: true }} /></Story>
<Story asChild name="a studio they can't use any more">
  <UseAs open {visit} sample={{ accounts, problem: "You can't use Ruken as that studio any more." }} />
</Story>
<Story asChild name="a page of another account"><OutdatedCard open reload={visit} /></Story>
<Story asChild name="the menu as a studio"><AppShell><MenuBar current="you" using={fern} /></AppShell></Story>
<Story asChild name="the menu as a studio with a long name">
  <AppShell><MenuBar current="feed" using={longFern} /></AppShell>
</Story>
<Story asChild name="after a press as a studio">
  <Toast stays by={fern} message={words.as.follow("Pixel Fern")} />
</Story>
<Story asChild name="after a press as a studio with a long name">
  <Toast stays by={longFern} place="top" message={words.as.like(long)} />
</Story>
<Story asChild name="what the team did"><DidPage {...did} list={{ rows, more: "6.4" }} /></Story>
<Story asChild name="what the team did, with nothing yet"><DidPage {...did} list={{ rows: [], more: null }} /></Story>
