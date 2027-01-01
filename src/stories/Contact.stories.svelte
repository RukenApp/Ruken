<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import Access from "../features/pages/contact/Access.svelte";
  import Contact from "../features/pages/contact/Contact.svelte";
  import Copying from "../features/pages/contact/Copying.svelte";
  import Write from "../features/pages/contact/Write.svelte";
  import StopEmails from "../features/pages/StopEmails.svelte";
  import PublicStage from "./PublicStage.svelte";

  const stop = () => Promise.resolve();
  const { Story } = defineMeta({ title: "Pages/Contact" });
</script>

<Story asChild name="every way"><PublicStage path="/contact"><Contact chat={false} /></PublicStage></Story>
<Story asChild name="every way, signed in"><PublicStage path="/contact"><Contact chat /></PublicStage></Story>
<Story asChild name="a private picture">
  <PublicStage path="/contact"><Write kind="private-picture" /></PublicStage>
</Story>
<Story asChild name="copying"><PublicStage path="/contact"><Write kind="copying" /></PublicStage></Story>
<Story asChild name="put it back"><PublicStage path="/contact"><Write kind="put-back" /></PublicStage></Story>
<Story asChild name="your details"><PublicStage path="/contact"><Write kind="privacy" /></PublicStage></Story>
<Story asChild name="police"><PublicStage path="/contact"><Write kind="police" /></PublicStage></Story>
<Story asChild name="hard to use"><PublicStage path="/contact"><Write kind="access" /></PublicStage></Story>
<Story asChild name="a security problem"><PublicStage path="/contact"><Write kind="security" /></PublicStage></Story>
<Story asChild name="something else"><PublicStage path="/contact"><Write kind="other" /></PublicStage></Story>
<Story asChild name="missing parts">
  <PublicStage path="/contact"><Write kind="copying" sample="missing" /></PublicStage>
</Story>
<Story asChild name="failed">
  <PublicStage path="/contact"><Write kind="other" sample="failed" /></PublicStage>
</Story>
<Story asChild name="too many">
  <PublicStage path="/contact"><Write kind="other" sample="limited" /></PublicStage>
</Story>
<Story asChild name="sent">
  <PublicStage path="/contact"><Write kind="private-picture" sample="sent" /></PublicStage>
</Story>
<Story asChild name="copied work"><PublicStage path="/copyright"><Copying /></PublicStage></Story>
<Story asChild name="with a disability"><PublicStage path="/accessibility"><Access /></PublicStage></Story>
<Story asChild name="stop a player's emails">
  <PublicStage path="/stop-emails"><StopEmails side="player" {stop} /></PublicStage>
</Story>
<Story asChild name="stop a maker's emails, failed">
  <PublicStage path="/stop-emails"><StopEmails side="maker" {stop} initial="failed" /></PublicStage>
</Story>
<Story asChild name="stopped emails">
  <PublicStage path="/stop-emails"><StopEmails side="player" {stop} initial="done" /></PublicStage>
</Story>
