<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { words as reviewWords } from "../lib/words/reviews/en.ts";
  import { page } from "$app/state";
  import { GamePageScreen, loadAchievementsList, previewLook, type GamePage } from "../features/games/games.browser.ts";
  import ReviewsPlayStage from "./ReviewsPlayStage.svelte";
  import sets from "./game-sets.json";
  import shot from "../../tests/support/sample-game/0.jpg";
  import {
    ReviewShell,
    ReviewForm,
    ReviewsTile,
    loadReviewsGlance,
    type Summary,
  } from "../features/reviews/reviews.browser.ts";
  import { reviewScore } from "../features/reviews/reviews.browser.ts";
  const { Story } = defineMeta({ title: "Games/Reviews" });
  const date = new Date("2026-12-01");
  const row = {
    id: "a",
    mine: false,
    name: "Fern",
    photo: null,
    stars: 4,
    words: "I loved the last jump.",
    hidden: false as const,
    yes: 3,
    no: 0,
    voted: null,
    showsPlayed: true,
    playedSeconds: 7200,
    tellAFriend: true,
    fromPlaytest: false,
    madeAt: date,
    changedAt: date,
    answer: { hidden: false as const, name: "Pixel", words: "Thanks for playing!", madeAt: date, changedAt: date },
  };
  const sample = (count: number): Summary => ({
    slug: "moss",
    maker: false,
    seconds: 7200,
    signedIn: true,
    mine: null,
    cursor: null,
    reviews: count ? [row] : [],
    score: reviewScore([{ stars: 4, tellAFriend: true, fromPlaytest: false, _count: count }]),
  });
  const data = sample(1);
  const changing = { ...data, mine: { ...row, mine: true }, reviews: [] };
  const noop = () => {};
  const glance = { onall: noop, onkeep: noop, onback: noop };
  const ratings = [5, 4, 2];
  const scored = {
    ...sample(3),
    slug: "orbit-hop",
    reviews: ratings.map((stars, i) => ({
      ...row,
      stars,
      id: String(i),
      name: ["Fern", "Lee", "Jay"][i]!,
      words: [row.words, "Easy to learn.", "Hard to land."][i]!,
      answer: i ? null : row.answer,
    })),
    score: reviewScore(ratings.map(stars => ({ stars, tellAFriend: stars > 2, fromPlaytest: false, _count: 1 }))),
  };
  const game: GamePage = {
    state: "ready",
    name: "Orbit Hop",
    slug: scored.slug,
    maker: "Pixel Fern",
    signedIn: true,
    needsCheck: false,
    about: "Guide your flying saucer through the falling stars.",
    age: "age_7",
    marks: [],
    why: [],
    also: [],
    tags: ["Arcade"],
    controls: ["gamepad"],
    players: ["Single player"],
    languages: ["English"],
    released: date,
    bytes: 6250000,
    week: 528,
    media: [{ kind: "picture", label: "First light", src: shot, poster: shot }],
    updates: [],
    achievements: [],
    versions: [],
    more: [],
  };
  const look = previewLook({ set: 263, order: [0, 1, 2, 3], font: "young" }, sets);
  const shell = { look, name: game.name, onback: noop, onkeep: noop };
  function withScore() {
    Object.assign(page.data, { reviews: scored });
  }

  const AchievementsList = await loadAchievementsList();
</script>

<Story asChild name="cant-yet" tags={["display"]}><ReviewForm data={{ ...data, seconds: 540 }} ondone={noop} /></Story>
<Story asChild name="blank"><ReviewForm {data} ondone={noop} /></Story>
<Story asChild name="starred"><ReviewForm {data} initial="starred" ondone={noop} /></Story>
<Story asChild name="no-stars"><ReviewForm {data} initial="no-stars" ondone={noop} /></Story>
<Story asChild name="posting"><ReviewForm {data} initial="posting" ondone={noop} /></Story>
<Story asChild name="failed"><ReviewForm {data} initial="failed" ondone={noop} /></Story>
<Story asChild name="changing"><ReviewForm data={changing} ondone={noop} /></Story>
<Story asChild name="deleting"><ReviewForm data={changing} initial="deleting" ondone={noop} /></Story>
<Story asChild name="taken-down form">
  <ReviewForm data={{ ...data, mine: { ...changing.mine, hidden: "down" } }} ondone={noop} />
</Story>
<Story asChild name="none"><ReviewsTile data={sample(0)} /></Story>
<Story asChild name="short"><ReviewsTile {data} /></Story>
<Story asChild name="scored"><ReviewsTile data={sample(3)} /></Story>
<Story asChild name="taken-down review">
  <ReviewsTile data={{ ...sample(0), mine: { ...changing.mine, hidden: "down" } }} />
</Story>
<Story asChild name="taken-down answer">
  <ReviewsTile data={{ ...data, maker: true, reviews: [{ ...row, answer: { ...row.answer, hidden: "down" } }] }} />
</Story>
<Story asChild name="review being checked">
  <ReviewsTile data={{ ...sample(0), mine: { ...changing.mine, hidden: "checking", words: null, answer: null } }} />
</Story>
<Story asChild name="list"><ReviewsTile full data={sample(3)} /></Story>
<Story asChild name="loading" tags={["display"]}><ReviewsTile data={undefined} /></Story>
<Story asChild name="load failed"><ReviewsTile data={null} /></Story>
{#snippet previewGlance(summary: Summary | null | undefined)}
  {#await loadReviewsGlance() then ReviewsGlance}
    <ReviewsGlance data={summary} {...glance} />
  {/await}
{/snippet}
<Story asChild name="glance mine">{@render previewGlance(changing)}</Story>
<Story asChild name="glance loading">{@render previewGlance(undefined)}</Story>
<Story asChild name="glance failed">{@render previewGlance(null)}</Story>
<Story asChild name="glance none">{@render previewGlance(sample(0))}</Story>
<Story asChild name="glance short">{@render previewGlance(data)}</Story>
<Story asChild name="glance scored">{@render previewGlance(sample(3))}</Story>
<Story asChild name="PlayCard open"><ReviewsPlayStage data={scored} initial="open" /></Story>
<Story asChild name="PlayCard reviews"><ReviewsPlayStage data={scored} initial="reviews" /></Story>
<Story asChild name="PlayCard write"><ReviewsPlayStage data={scored} initial="reviews" startWriting /></Story>
<Story asChild name="PlayCard change">
  <ReviewsPlayStage data={{ ...scored, mine: changing.mine }} initial="reviews" startWriting />
</Story>
{#snippet reviews()}<ReviewsTile data={scored} />{/snippet}
<Story asChild name="GamePageScreen felt reviews" beforeEach={withScore}>
  <GamePageScreen Achievements={AchievementsList} {reviewWords} {game} {reviews} onback={noop} />
</Story>
<Story asChild name="GamePageScreen Wada reviews" beforeEach={withScore}>
  <GamePageScreen Achievements={AchievementsList} {reviewWords} game={{ ...game, look }} {reviews} onback={noop} />
</Story>
<Story asChild name="ReviewShell Wada list">
  <ReviewShell {...shell} heading="3 reviews"><ReviewsTile full data={scored} /></ReviewShell>
</Story>
<Story asChild name="ReviewShell Wada paused">
  <ReviewShell {...shell} heading="3 reviews" fromPlay><ReviewsTile full data={scored} /></ReviewShell>
</Story>
<Story asChild name="ReviewShell write">
  <ReviewShell {...shell} look={null} heading="Write a review"><ReviewForm data={scored} ondone={noop} /></ReviewShell>
</Story>
<Story asChild name="ReviewShell write starred">
  <ReviewShell {...shell} look={null} heading="Write a review">
    <ReviewForm data={scored} initial="starred" ondone={noop} />
  </ReviewShell>
</Story>
<Story asChild name="ReviewShell changing">
  <ReviewShell {...shell} look={null} heading="Change your review">
    <ReviewForm data={changing} ondone={noop} />
  </ReviewShell>
</Story>
<Story asChild name="ReviewShell Wada write">
  <ReviewShell {...shell} heading="Write a review"><ReviewForm data={scored} ondone={noop} /></ReviewShell>
</Story>
