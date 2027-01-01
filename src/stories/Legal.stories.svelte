<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import PublicFrame from "../features/pages/frame/PublicFrame.svelte";
  import Terms from "../routes/(public)/terms/+page.svelte";
  import Rules from "../routes/(public)/rules/+page.svelte";
  import Privacy from "../routes/(public)/privacy/+page.svelte";
  import Cookies from "../routes/(public)/cookies/+page.svelte";
  import MakerAgreement from "../routes/(public)/legal/maker-agreement/+page.svelte";

  // Each page stands in its frame, as on Ruken.
  const { Story } = defineMeta({ title: "Pages/Legal" });
</script>

<Story asChild name="Terms"><main><PublicFrame path="/terms" signedIn={false}><Terms /></PublicFrame></main></Story>
<Story asChild name="House rules">
  <main><PublicFrame path="/rules" signedIn={false}><Rules /></PublicFrame></main>
</Story>
<Story asChild name="Privacy">
  <main>
    <PublicFrame path="/privacy" signedIn={false}>
      <Privacy
        data={{
          pays: false,
          shares: false,
          fans: false,
          team: false,
          editors: false,
          history: false,
          asStudio: false,
          deeper: false,
          notices: false,
          playerEmails: false,
          translates: false,
        }}
      />
    </PublicFrame>
  </main>
</Story>
<Story asChild name="Privacy where someone can be paid">
  <main>
    <PublicFrame path="/privacy" signedIn={false}>
      <Privacy
        data={{
          pays: true,
          shares: true,
          fans: true,
          team: true,
          editors: true,
          history: true,
          asStudio: true,
          deeper: true,
          notices: true,
          playerEmails: true,
          translates: true,
        }}
      />
    </PublicFrame>
  </main>
</Story>
<Story asChild name="Cookies">
  <main>
    <PublicFrame path="/cookies" signedIn>
      <Cookies data={{ consent: { errors: false, analytics: false, day: null, answered: false } }} />
    </PublicFrame>
  </main>
</Story>
<Story asChild name="Maker agreement">
  <main><PublicFrame path="/legal/maker-agreement" signedIn={false}><MakerAgreement /></PublicFrame></main>
</Story>
