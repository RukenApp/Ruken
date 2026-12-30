<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { toMonth, type Fans } from "../features/money/money.browser.ts";
  import { FansCard, FansPage } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Studio/Bring a fan" });
  const visit = () => undefined,
    origin = "https://ruken.io";
  // The longest a page's name can be, with no space to break at.
  const long = "Themossyfrogsandlanternsstudioofthenorth";
  const month = (name: string, cents: number) => ({ month: toMonth(name), cents });
  const none: Fans = { studio: "Pixel Fern", handle: "pixelfern", count: 0, months: [], ends: null, ended: 0 };
  const some: Fans = { ...none, count: 4, months: [month("2026-11", 880)], ends: "2027-08-04" };
  const many: Fans = {
    studio: long,
    handle: "a".repeat(30),
    count: 12_408,
    months: [month("2026-11", 1_458_012), month("2026-10", 0), month("2026-09", -235), month("2026-08", 122_020)],
    ends: "2027-08-04",
    ended: 0,
  };
</script>

<Story asChild name="no fans yet"><FansPage {origin} fans={none} /></Story>
<Story asChild name="no game out"><FansPage {origin} fans={{ ...none, handle: null }} /></Story>
<Story asChild name="fans who didn't pay yet"><FansPage {origin} fans={{ ...none, count: 1 }} /></Story>
<Story asChild name="fans"><FansPage {origin} paid fans={some} /></Story>
<Story asChild name="a fan's 12 months ended"><FansPage {origin} paid fans={{ ...some, ended: 1 }} /></Story>
<Story asChild name="many fans and a long name"><FansPage {origin} paid fans={many} /></Story>
<Story asChild name="fans, and the game is gone"><FansPage {origin} paid fans={{ ...some, handle: null }} /></Story>
<Story asChild name="sharing the link"><FansPage {origin} fans={none} sample={{ sharing: true }} /></Story>
<Story asChild name="on Money, no fans yet"><div class="studio rk-solid"><FansCard {visit} fans={none} /></div></Story>
<Story asChild name="on Money, fans"><div class="studio rk-solid"><FansCard {visit} fans={some} /></div></Story>
<Story asChild name="on Money, many fans and a long name">
  <div class="studio rk-solid"><FansCard {visit} fans={many} /></div>
</Story>
