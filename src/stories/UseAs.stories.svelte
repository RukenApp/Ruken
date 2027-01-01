<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { outdatedCard, UseAs as loadUseAs, type Account } from "../features/studios/studios.browser.ts";
  import AppShell from "../lib/ui/AppShell.svelte";
  import MenuBar from "../lib/ui/MenuBar.svelte";
  import Toast from "../lib/ui/Toast.svelte";
  import { words } from "../lib/words/actions/en.ts";
  import photo from "./clips/ladder/maker-photo.jpg";

  const { default: UseAs } = await loadUseAs(),
    { default: OutdatedCard } = await outdatedCard();
  const { Story } = defineMeta({ title: "Accounts/Use Ruken as" });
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
<Story asChild name="after a press as a studio" tags={["display"]}>
  <Toast stays by={fern} message={words.as.follow("Pixel Fern")} />
</Story>
<Story asChild name="after a press as a studio with a long name" tags={["display"]}>
  <Toast stays by={longFern} place="top" message={words.as.like(long)} />
</Story>
