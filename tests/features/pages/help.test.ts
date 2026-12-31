import { expect, it, spyOn } from "bun:test";
import { COMMANDS } from "../../../packages/ruken/cli.js";
import { load as answer } from "../../../src/routes/(public)/help/[article=article]/+page.ts";
import { load as frame } from "../../../src/routes/(public)/help/+layout.server.ts";
import {
  articlesOf,
  answerLink,
  byTopic,
  featured,
  topics,
  topicOf,
  typed,
} from "../../../src/features/pages/help/articles.ts";
import { finalFrom, paydayOf, toMonth } from "../../../src/features/money/calendar.ts";
import { rulesFor } from "../../../src/features/money/rules.ts";
import { guideLines, KIT_LINE } from "../../../src/features/studio/kit-lines.ts";
import { search } from "../../../src/features/pages/help/search.ts";
import { safeFromPath } from "../../../src/features/shell/back.ts";
import { words } from "../../../src/lib/words/help/en.ts";
import { ids as articleIds, match as article } from "../../../src/params/article.ts";
import { ids as topicIds, match as topic } from "../../../src/params/topic.ts";
import { params } from "../../../src/params/index.ts";

it("registers exactly the public answers and five topics", async () => {
  // `mpaid` is no public answer until somebody can be paid.
  const all: string[] = [...articlesOf(), "mpaid"].sort(),
    registered: string[] = [...articleIds].sort();
  expect(registered).toEqual(all);
  expect(Object.keys(words.answers).sort()).toEqual(all);
  expect(topicIds).toEqual(topics);
  expect(topics).toEqual(["signing-in", "playing", "safety", "buying", "making"]);
  expect(featured.length).toBeLessThanOrEqual(5);
  for (const id of articlesOf()) {
    expect(article(id)).toBe(true);
    expect(await params.article["~standard"].validate(id)).toEqual({ value: id });
  }
  for (const id of topics) {
    expect(topic(id)).toBe(true);
    expect(await params.topic["~standard"].validate(id)).toEqual({ value: id });
  }
  for (const id of ["acancel", "arefund", "anoref", "aextras", "topic", "constructor", "github/", ""]) {
    expect(article(id)).toBe(false);
    expect(topic(id)).toBe(false);
  }
});

it("searches titles and first lines only, without sending a request", () => {
  const calls = spyOn(globalThis, "fetch");
  try {
    expect(search("  PASSWORD ", words)).toEqual(["aforgot"]);
    expect(search("Wi-Fi", words)).toEqual(["astart"]);
    expect(search("didn’t", words)).toEqual(["acode"]);
    expect(search("Tap Send it again", words)).toEqual([]);
    expect(search("   ", words)).toEqual([]);
    expect(calls).not.toHaveBeenCalled();
  } finally {
    calls.mockRestore();
  }
});

it("answers what people ask when something is wrong", () => {
  const found = (query: string) => search(query, words);
  expect(found("report")).toEqual(["report-something"]);
  expect(found("block")).toEqual(["block-someone"]);
  expect(found("warning")).toEqual(["got-a-warning"]);
  expect(found("delete my account")).toEqual(["delete-my-account"]);
  expect(found("invite")).toEqual(["get-into-ruken"]);
});

// A person looks for the very words on the button.
it("names each button in the safety answers as it is written on the button, in every language", async () => {
  type Named = Record<string, string>;
  for (const language of ["en", "es", "pt-BR", "ja", "ko", "zh-Hans", "fr", "ru"]) {
    const from = async (folder: string) => (await import(`../../../src/lib/words/${folder}${language}.ts`)).words;
    const [help, app, actions, people, invites, settings] = await Promise.all(
      ["help/", "", "actions/", "people/", "invites/", "settings/"].map(from),
    );
    const said = (id: string) => (help.answers[id].lines as string[]).join(" ");
    const menu = people.menu as Named;
    for (const label of [actions.taste.report, app.playCard.problem, menu.more, menu.report, app.report.send])
      expect(said("report-something")).toContain(label);
    for (const label of [menu.more, menu.block, menu.mute, people.list.title])
      expect(said("block-someone")).toContain(label);
    expect(said("delete-my-account")).toContain(settings.delete);
    expect(said("get-into-ruken")).toContain(invites.join);
    for (const id of ["got-a-warning", "account-paused"]) expect(said(id)).toContain(app.appeal.title);
  }
});

it("shows the kit lines that Studio shows, and commands the command line knows", () => {
  for (const [, line] of guideLines({}).pause) expect(typed["ruken-kit"]).toContain(line);
  expect(typed["ruken-kit"]).toContain(KIT_LINE);
  const known = COMMANDS.map(({ name }) => name);
  for (const [, name] of typed.terminal!.matchAll(/^npx @ruken\/cli (\S+)/gm)) expect(known).toContain(name!);
});

it("links back to the topic or guide on this site", () => {
  for (const from of [...topics, "get-your-game-on-ruken"] as const) {
    for (const id of from === "get-your-game-on-ruken" ? (["github", "record-screen"] as const) : byTopic[from]) {
      const url = new URL(answerLink(id, from), "https://ruken.io");
      expect(url.origin).toBe("https://ruken.io");
      const path = url.searchParams.get("from");
      expect(safeFromPath(path)).toBe(from === "get-your-game-on-ruken" ? "/help/" + from : "/help/topic/" + from);
      if (from !== "get-your-game-on-ruken") expect(topicOf(id, path)).toBe(from);
    }
  }
});

it("says when a maker is paid only where somebody can be", async () => {
  expect(articlesOf()).not.toContain("mpaid");
  expect([search("get paid", words), search("get paid", words, true)]).toEqual([[], ["mpaid"]]);
  type Load = Parameters<typeof answer>[0];
  const asked = async (production: boolean) => {
    const pays = (await frame({ locals: { root: { auth: { production } } } } as unknown as Parameters<
      typeof frame
    >[0])) as { pays: boolean };
    return answer({
      parent: async () => ({ languages: ["en"], ...pays }),
      params: { article: "mpaid" },
      url: new URL("https://ruken.io/help/mpaid"),
    } as unknown as Load);
  };
  await expect(asked(true)).rejects.toMatchObject({ status: 404 });
  expect(await asked(false)).toMatchObject({ article: "mpaid", title: "When do I get paid?" });
  // The words can't drift from the rules that pay.
  const said = words.answers.mpaid.lines.join(" "),
    october = toMonth("2026-10");
  expect(said).toContain("owed $" + rulesFor(october).leastCents / 100n + ".");
  expect([paydayOf(toMonth("2026-09")), finalFrom(toMonth("2026-09"))].map(String)).toEqual([
    "2026-10-15",
    "2026-10-10",
  ]);
  for (const day of ["from the 15th", "before the 10th"]) expect(said).toContain(day);
});

it("keeps private contacts and deferred answers out of public Help", () => {
  const open = { ...words.answers, mpaid: undefined };
  // Ask Ruken has its own card, which the page shows only once the help chat is open.
  // The command line has an answer of its own, and its name holds the only @.
  expect(JSON.stringify({ ...words, ask: undefined, answers: open }).replaceAll("npx @ruken/cli", "")).not.toMatch(
    /@|\d{3}[) -]+\d{3}-\d{4}|npx @?ruken|inbox|ask ruken|text help|did this help|refund|extras|when do i get paid|cancel my membership/i,
  );
});
