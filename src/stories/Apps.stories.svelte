<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import Apps from "../features/pages/apps/Apps.svelte";
  import type { downloads } from "../features/pages/apps/downloads.ts";
  import AppsStage from "./AppsStage.svelte";
  import PublicStage from "./PublicStage.svelte";

  const { Story } = defineMeta({ title: "Pages/Apps" });
  // Made-up files, so the page is drawn the same whatever Ruken gives out today.
  const file = (name: string, bytes: number) => ({ file: name, version: "1.0.0", bytes, sha256: "0".repeat(64) });
  const offered: typeof downloads = {
    mac: file("Ruken-mac.dmg", 9_400_000),
    windows: file("Ruken-windows.exe", 3_100_000),
    linux: file("Ruken-linux.deb", 3_900_000),
    android: file("Ruken-android.apk", 1_100_000),
  };
</script>

<Story asChild name="Mac"><PublicStage path="/apps"><Apps system="mac" {offered} /></PublicStage></Story>
<Story asChild name="Windows"><PublicStage path="/apps"><Apps system="windows" {offered} /></PublicStage></Story>
<Story asChild name="Linux"><PublicStage path="/apps"><Apps system="linux" {offered} /></PublicStage></Story>
<Story asChild name="Android"><PublicStage path="/apps"><Apps system="android" {offered} /></PublicStage></Story>
<Story asChild name="iPhone"><PublicStage path="/apps"><Apps system="iphone" {offered} /></PublicStage></Story>
<Story asChild name="picked for another device">
  <PublicStage path="/apps"><Apps system="windows" picked {offered} /></PublicStage>
</Story>
<Story asChild name="no file for this device yet">
  <PublicStage path="/apps"><Apps system="windows" offered={{}} /></PublicStage>
</Story>
<Story asChild name="a device it doesn't know">
  <PublicStage path="/apps"><Apps system={null} {offered} /></PublicStage>
</Story>
<Story asChild name="picked first, then not"><AppsStage {offered} /></Story>
