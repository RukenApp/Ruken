<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import PublicStage from "./PublicStage.svelte";

  const { Story } = defineMeta({ title: "Frame/Public" });
</script>

<Story asChild name="PublicFrame, signed out"><PublicStage /></Story>
<Story asChild name="PublicFrame, signed in"><PublicStage path="/about" signedIn /></Story>
<Story asChild name="PublicFrame, only today's lines"><PublicStage today /></Story>
<Story asChild name="PublicFrame, menu open"><PublicStage sample="menu" /></Story>
<Story asChild name="PublicFrame, menu open signed in">
  <PublicStage sample="menu" signedIn path="/how-we-choose" />
</Story>
<Story asChild name="PublicFrame, menu open inside More"><PublicStage sample="menu" path="/terms" /></Story>
<Story asChild name="PublicFrame, More open"><PublicStage sample="more" /></Story>
<Story asChild name="PublicFrame, gamepad in use"><PublicStage pad /></Story>
