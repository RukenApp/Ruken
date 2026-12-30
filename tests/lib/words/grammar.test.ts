// What the other languages need from the code (plan, Slice 11.6 B): the form a number takes, how long ago, and names of countries.
import { describe, expect, it } from "bun:test";
import { COUNTRIES, countriesIn, countryName } from "../../../src/features/accounts/countries.ts";
import { pickPeopleWords } from "../../../src/lib/words/people/index.ts";
import { countsIn } from "../../../src/lib/words/counts.ts";
import { agoIn } from "../../../src/lib/words/relative-time.ts";

const MINUTE = 60_000,
  HOUR = 60 * MINUTE,
  DAY = 24 * HOUR;

describe("countsIn", () => {
  it("gives a Russian number the form it takes", () => {
    const counts = countsIn("ru"),
      games = (n: number) => counts(n, { one: "# игра", few: "# игры", many: "# игр", other: "# игры" });
    expect([1, 2, 5, 11, 21, 22, 112].map(games)).toEqual([
      "1 игра",
      "2 игры",
      "5 игр",
      "11 игр",
      "21 игра",
      "22 игры",
      "112 игр",
    ]);
  });

  it("says none as one in French, and falls back to the form every language has", () => {
    const fr = countsIn("fr");
    expect([0, 1, 2].map(n => fr(n, { one: "# jeu", other: "# jeux" }))).toEqual(["0 jeu", "1 jeu", "2 jeux"]);
    expect(countsIn("ja")(1240, { other: "#本のゲーム" })).toBe("1,240本のゲーム");
  });
});

describe("agoIn", () => {
  const times = [59_999, MINUTE, 5 * MINUTE, HOUR, 23 * HOUR, DAY, 2 * DAY];

  it("keeps the English it had", () => {
    expect(times.map(agoIn("en", "just now"))).toEqual([
      "just now",
      "1 minute ago",
      "5 minutes ago",
      "1 hour ago",
      "23 hours ago",
      "yesterday",
      "2 days ago",
    ]);
  });

  it("says it in another language, with its forms", () => {
    expect(times.map(agoIn("ru", "только что"))).toEqual([
      "только что",
      "1 минуту назад",
      "5 минут назад",
      "1 час назад",
      "23 часа назад",
      "вчера",
      "позавчера",
    ]);
    expect(agoIn("fr", "à l'instant")(3 * DAY)).toBe("il y a 3 jours");
  });
});

describe("countriesIn", () => {
  it("names one country", () =>
    expect([countryName("AU", "en"), countryName("AU", "fr")]).toEqual(["Australia", "Australie"]));

  it("puts every open country before the closed ones in English too", () => {
    const listed = countriesIn("en");
    expect(listed.slice(0, 6).map(({ code }) => code)).toEqual(["US", "CA", "AU", "JP", "NZ", "AD"]);
    expect(listed.filter(({ open }) => !open)).toEqual(COUNTRIES.filter(({ open }) => !open));
    expect(listed).toHaveLength(COUNTRIES.length);
  });

  it("names the countries in the language, the open ones first", () => {
    const names = countriesIn("fr").map(({ name }) => name);
    expect(names.slice(0, 5)).toEqual(["Australie", "Canada", "États-Unis", "Japon", "Nouvelle-Zélande"]);
    expect(names.indexOf("Allemagne")).toBeLessThan(names.indexOf("Suisse"));
    expect(names).toHaveLength(COUNTRIES.length);
  });
});

it("counts one follower and one review as one", () => {
  const { follows, page } = pickPeopleWords();
  expect([
    follows.followers(1),
    follows.followers(0),
    follows.counted.followers("1", 1),
    follows.counted.following("1", 1),
    page.reviewCount(1),
    page.reviewCount(2),
  ]).toEqual(["Follower", "Followers", "1 Follower", "1 Following", "Review", "Reviews"]);
});
