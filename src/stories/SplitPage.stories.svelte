<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { SplitPage } from "../features/money/money.browser.ts";

  const { Story } = defineMeta({ title: "Pages/How a studio's money is shared", tags: ["display"] });
  // The longest a page's name can be, with no space to break at.
  const long = "Themossyfrogsandlanternsstudioofthenorth";
  const page = {
    handle: "pixelfern",
    extraPercent: 70,
    split: {
      studio: "Pixel Fern",
      friends: false,
      shares: [
        { name: "Pixel Fern", percent: 60 },
        { name: "Leo", percent: 40 },
      ],
    },
  };
  const ten = [
    { name: long, percent: 55 },
    ...Array.from({ length: 9 }, (_, n) => ({ name: n % 3 ? long + " · @sam-" + String(n) : null, percent: 5 })),
  ];
</script>

<Story asChild name="two people"><SplitPage {...page} /></Story>
<Story asChild name="once people are paid"><SplitPage {...page} paid /></Story>
<Story asChild name="once makers can bring fans"><SplitPage {...page} fans /></Story>
<Story asChild name="just the maker">
  <SplitPage {...page} split={{ ...page.split, shares: [{ name: "Pixel Fern", percent: 100 }] }} />
</Story>
<Story asChild name="a maker under 18"><SplitPage {...page} split={{ ...page.split, friends: true }} /></Story>
<Story asChild name="someone whose name isn't shown">
  <SplitPage
    {...page}
    split={{
      ...page.split,
      shares: [
        { name: "Pixel Fern", percent: 60 },
        { name: null, percent: 40 },
      ],
    }}
  />
</Story>
<Story asChild name="ten people with long names">
  <SplitPage {...page} handle={"a".repeat(30)} split={{ studio: long, friends: true, shares: ten }} />
</Story>
<Story asChild name="Public split"><SplitPage {...page} pool={10} /></Story>
