<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import Button from "../lib/ui/Button.svelte";
  import Stage from "./Stage.svelte";

  // Reference: Game Pass (one big obvious main action). Words in stories are sample data, not block words.
  const { Story } = defineMeta({ title: "Controls/Button", component: Button });
</script>

<Story asChild name="Button, main, rest"><Stage><Button variant="main" state="rest">Send</Button></Stage></Story>
<Story asChild name="Button, main, busy"><Stage><Button variant="main" state="busy">Send</Button></Stage></Story>
<Story asChild name="Button, main, failed"><Stage><Button variant="main" state="failed">Send</Button></Stage></Story>
<Story asChild name="Button, main, disabled" tags={["display"]}>
  <Stage><Button variant="main" state="disabled">Send</Button></Stage>
</Story>
<Story asChild name="Button, quiet, rest"><Stage><Button variant="quiet" state="rest">Send</Button></Stage></Story>
<Story asChild name="Button, quiet, busy"><Stage><Button variant="quiet" state="busy">Send</Button></Stage></Story>
<Story asChild name="Button, quiet, failed"><Stage><Button variant="quiet" state="failed">Send</Button></Stage></Story>
<Story asChild name="Button, quiet, disabled" tags={["display"]}>
  <Stage><Button variant="quiet" state="disabled">Send</Button></Stage>
</Story>
<Story asChild name="Button, plain, rest"><Stage><Button variant="plain" state="rest">Send</Button></Stage></Story>
<Story asChild name="Button, plain, busy"><Stage><Button variant="plain" state="busy">Send</Button></Stage></Story>
<Story asChild name="Button, plain, failed"><Stage><Button variant="plain" state="failed">Send</Button></Stage></Story>
<Story asChild name="Button, plain, disabled" tags={["display"]}>
  <Stage><Button variant="plain" state="disabled">Send</Button></Stage>
</Story>
<Story asChild name="Button, link, rest"><Stage><Button variant="link" state="rest">Send</Button></Stage></Story>
<Story asChild name="Button, link, busy"><Stage><Button variant="link" state="busy">Send</Button></Stage></Story>
<Story asChild name="Button, link, failed"><Stage><Button variant="link" state="failed">Send</Button></Stage></Story>
<Story asChild name="Button, link, disabled" tags={["display"]}>
  <Stage><Button variant="link" state="disabled">Send</Button></Stage>
</Story>
<Story asChild name="Button, danger, rest"><Stage><Button variant="danger" state="rest">Send</Button></Stage></Story>
<Story asChild name="Button, danger, busy"><Stage><Button variant="danger" state="busy">Send</Button></Stage></Story>
<Story asChild name="Button, danger, failed">
  <Stage><Button variant="danger" state="failed">Send</Button></Stage>
</Story>
<Story asChild name="Button, danger, disabled" tags={["display"]}>
  <Stage><Button variant="danger" state="disabled">Send</Button></Stage>
</Story>
<Story asChild name="Button, main, pressed"><Stage><Button variant="main" shown="pressed">Send</Button></Stage></Story>
<Story asChild name="Button, main, focus ring"><Stage><Button variant="main" shown="focus">Send</Button></Stage></Story>
<Story asChild name="Button, remove"><Stage><Button variant="remove">Remove</Button></Stage></Story>
<Story asChild name="Button, quiet over a clip">
  <Stage clip><Button variant="quiet" overClip>Not now</Button></Stage>
</Story>
<Story asChild name="Button, main over a clip"><Stage clip><Button overClip>Play</Button></Stage></Story>
