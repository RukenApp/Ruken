<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import Terms from "../routes/terms/+page.svelte";
  import Privacy from "../routes/privacy/+page.svelte";
  import Cookies from "../routes/cookies/+page.svelte";
  import Stage from "./Stage.svelte";

  const { Story } = defineMeta({ title: "Pages/Legal" });
</script>

<Story asChild name="Terms"><Stage><Terms /></Stage></Story>
<Story asChild name="Privacy"><Stage><Privacy /></Stage></Story>
<Story asChild name="Cookies"><Stage><Cookies data={{ consent: { errors: false, analytics: false, day: null } }} /></Stage></Story>
