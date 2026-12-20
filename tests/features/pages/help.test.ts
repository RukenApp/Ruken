import { expect, it, spyOn } from "bun:test";
import { articles, answerLink, byTopic, featured, topics, topicOf } from "../../../src/features/pages/help/articles.ts";
import { search } from "../../../src/features/pages/help/search.ts";
import { safeFromPath } from "../../../src/features/shell/back.ts";
import { words } from "../../../src/lib/words/help/en.ts";
import { ids as articleIds, match as article } from "../../../src/params/article.ts";
import { ids as topicIds, match as topic } from "../../../src/params/topic.ts";
import { params } from "../../../src/params/index.ts";

it("registers exactly the public answers and four topics", async () => {
  expect([...articleIds].sort()).toEqual([...articles].sort());
  expect(Object.keys(words.answers).sort()).toEqual([...articles].sort());
  expect(topicIds).toEqual(topics);
  expect(topics).toEqual(["signing-in", "playing", "buying", "making"]);
  expect(featured.length).toBeLessThanOrEqual(5);
  for (const id of articles) {
    expect(article(id)).toBe(true);
    expect(await params.article["~standard"].validate(id)).toEqual({ value: id });
  }
  for (const id of topics) {
    expect(topic(id)).toBe(true);
    expect(await params.topic["~standard"].validate(id)).toEqual({ value: id });
  }
  for (const id of ["acancel", "arefund", "anoref", "aextras", "mpaid", "topic", "constructor", "github/", ""]) {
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

it("links back to the topic or guide on this site", () => {
  for (const from of [...topics, "get-your-game-on-ruken"] as const) {
    for (const id of from === "get-your-game-on-ruken" ? ["github", "record-screen"] as const : byTopic[from]) {
      const url = new URL(answerLink(id, from), "https://ruken.io");
      expect(url.origin).toBe("https://ruken.io");
      const path = url.searchParams.get("from");
      expect(safeFromPath(path)).toBe(from === "get-your-game-on-ruken" ? "/help/" + from : "/help/topic/" + from);
      if (from !== "get-your-game-on-ruken") expect(topicOf(id, path)).toBe(from);
    }
  }
});

it("keeps private contacts and deferred answers out of public Help", () => {
  expect(JSON.stringify(words)).not.toMatch(/@|\d{3}[) -]+\d{3}-\d{4}|npx ruken|inbox|ask ruken|text help|did this help|refund|extras|when do i get paid|cancel my membership/i);
});
