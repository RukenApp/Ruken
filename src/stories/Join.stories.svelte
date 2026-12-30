<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { JoinPage, PayPage, DonePage } from "../features/membership/membership.browser.ts";
  import { pickMoneyPageWords } from "../lib/words/moneypages/index.ts";
  import wide from "./clips/wide.mp4";
  import tall from "./clips/ladder/tall/240.mp4";
  import small from "./clips/small.mp4";
  const { Story } = defineMeta({ title: "Membership/Join" });
  const clips = [wide, tall, small].map(src => ({ src, label: "Orbit Hop" }));
  const game = { slug: "test-orbit-hop", name: "Orbit Hop" };
  const onback = () => {};
  const onlaunch = (event: MouseEvent) => event.preventDefault();
  const next = "/play/" + game.slug;
  const { join } = pickMoneyPageWords("en"),
    from = (handle: string, name: string) => ({ handle, line: join.from(name), pays: join.line(name) });
</script>

<Story asChild name="join"><JoinPage {onback} {next} {clips} /></Story>
<Story asChild name="join joining"><JoinPage {onback} {next} {clips} sample="joining" /></Story>
<Story asChild name="join failed"><JoinPage {onback} {next} {clips} sample="failed" /></Story>
<Story asChild name="join offline"><JoinPage {onback} {next} {clips} sample="offline" /></Story>
<Story asChild name="join signed-out"><JoinPage {onback} {next} {clips} signedOut /></Story>
<Story asChild name="join sign in first"><JoinPage {onback} {next} {clips} signedOut asking /></Story>
<Story asChild name="join from a maker's link">
  <JoinPage {onback} {next} {clips} from={from("pixelfern", "Pixel Fern")} />
</Story>
<Story asChild name="join from a maker with a long name">
  <JoinPage {onback} {next} {clips} signedOut from={from("a".repeat(30), "Themossyfrogsandlanternsstudioofthenorth")} />
</Story>
<Story asChild name="join member"><JoinPage {onback} {next} {clips} member {game} /></Story>
<Story asChild name="done"><DonePage {onlaunch} {clips} {game} /></Story>
<Story asChild name="done feed"><DonePage {onlaunch} {clips} game={null} /></Story>
<Story asChild name="pay blank"><PayPage {onback} {next} {clips} sample="blank" /></Story>
<Story asChild name="pay loading"><PayPage {onback} {next} {clips} sample="loading" /></Story>
<Story asChild name="pay loadfail"><PayPage {onback} {next} {clips} sample="loadfail" /></Story>
<Story asChild name="pay typing"><PayPage {onback} {next} {clips} sample="typing" /></Story>
<Story asChild name="pay bad"><PayPage {onback} {next} {clips} sample="bad" /></Story>
<Story asChild name="pay filled"><PayPage {onback} {next} {clips} sample="filled" /></Story>
<Story asChild name="pay paying" tags={["display"]}><PayPage {onback} {next} {clips} sample="paying" /></Story>
<Story asChild name="pay failed"><PayPage {onback} {next} {clips} sample="failed" /></Story>
<Story asChild name="pay offbuy"><PayPage {onback} {next} {clips} sample="offbuy" /></Story>
<Story asChild name="pay crypto"><PayPage {onback} {next} {clips} sample="crypto" /></Story>
<Story asChild name="pay cloading"><PayPage {onback} {next} {clips} sample="cloading" /></Story>
<Story asChild name="pay cloadfail"><PayPage {onback} {next} {clips} sample="cloadfail" /></Story>
<Story asChild name="pay cwait"><PayPage {onback} {next} {clips} sample="cwait" /></Story>
<Story asChild name="pay scan"><PayPage {onback} {next} {clips} sample="scan" /></Story>
<Story asChild name="pay cfail"><PayPage {onback} {next} {clips} sample="cfail" /></Story>
