<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import AppVersion from "../features/app-version/AppVersion.svelte";
  import AppVersionStage from "./AppVersionStage.svelte";
  import PublicStage from "./PublicStage.svelte";

  const { Story } = defineMeta({ title: "App/Version" });
</script>

<Story asChild name="A new version is ready"><AppVersionStage /></Story>
<Story asChild name="This version is too old">
  <PublicStage><AppVersion path="/feed" what="too old" /></PublicStage>
</Story>
