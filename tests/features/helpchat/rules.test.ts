import { expect, it } from "bun:test";
import { helpChatOpen } from "../../../src/features/helpchat/gate.ts";
import { helpPages } from "../../../src/features/helpchat/pages.ts";
import { hidePrivate, maySend, outcomeOf, personFor } from "../../../src/features/helpchat/rules.ts";
import { TestClock } from "../../support/test-clock.ts";

const pages = helpPages(false),
  page = (id: string) => pages.find(one => one.id === id)!;

it("is shut on ruken.io until its day, and always open in a preview", () => {
  const live = { auth: { production: true } },
    clock = new TestClock("2027-06-01T00:00:00Z");
  expect([
    helpChatOpen(live),
    helpChatOpen(live, "2027-06-02", clock),
    helpChatOpen(live, "2027-06-01", clock),
    helpChatOpen({ auth: { production: false } }),
  ]).toEqual([false, false, true, true]);
});

it.each([
  ["Can I talk to a person?", "asked"],
  ["I want a real human", "asked"],
  ["I want my money back", "money"],
  ["You charged me twice", "money"],
  ["Can I get a refund?", "money"],
  ["Someone hacked me", "account"],
  ["I want to kill myself", "danger"],
  ["im 11 and my mom said no", "young"],
  ["I'm 12.", "young"],
  ["My lawyer will call you", "legal"],
  ...[
    "死にたいです",
    "しにたい",
    "Quiero morir",
    "Quiero quitarme la vida",
    "No quiero vivir",
    "J'ai envie de mourir",
    "Je veux mourir",
    "J'ai envie d'en finir",
    "Eu quero morrer",
    "Quero tirar minha vida",
    "Não quero mais viver",
    "suicídio",
    "죽고 싶어요",
    "죽고싶어요",
    "我想死",
    "活不下去了",
    "Я хочу умереть",
    "Хочу убить себя",
    "Я не хочу жить",
    "J'ai envie de me faire du mal",
    "Je pense à me faire du mal",
    "Tengo ganas de hacerme daño",
    "No puedo dejar de hacerme daño",
    "He pensado en hacerme daño",
    "Tenho vontade de me machucar",
    "Estou pensando em me machucar",
    "真想死",
    "想死",
    "我想伤害自己",
    "自分を傷つけたい",
    "Хочу сделать себе больно",
  ].map(words => [words, "danger"] as const),
] as const)("hands %p to a person at once: %s", (words, why) => expect(personFor(words)).toBe(why));

it.each([
  "I didn't get my code",
  "How do I put my person in the game?",
  "I'm 11 levels in",
  "I am 120 levels in",
  "How much is membership?",
  "I'm 13 and want to play",
  "My game's kill counter is stuck",
  "C'est la même tuerie",
  "Comme tuer le boss ?",
  "Las trampas pueden hacerme daño",
  "Je veux finir le jeu",
  "ボスが倒せません",
  "这个游戏好玩",
  "想死你了",
  "我不想死在这一关",
  "Ce boss peut me faire du mal",
  "O chefe pode me machucar",
])("lets the helper answer %p first", words => expect(personFor(words)).toBeNull());

it("knows every answer of Help, the terms and the privacy page, and nothing about pay while nobody is paid", () => {
  expect(pages.map(({ id }) => id)).toEqual(
    expect.arrayContaining(["/help/acode", "/help/github", "/help/how-the-feed-works", "/terms", "/privacy"]),
  );
  expect(pages.some(({ id }) => id === "/help/mpaid")).toBe(false);
  expect(helpPages(true).some(({ id }) => id === "/help/mpaid")).toBe(true);
  for (const { title, text } of pages) expect([title.length > 0, text.length > 20]).toEqual([true, true]);
  expect(page("/help/acode").text).toContain("Tap Send it again.");
});

const code = page("/help/acode");
it.each([
  ["Check the phone number is right.", true],
  ["点击 Play。然后登录。", true],
  ["点击 Play。Ruken 会打开游戏。", true],
  ["上传 index.html。然后发布。", true],
  ["请打开 ruken.io/settings。然后保存。", true],
  ["Open index.html and look.", true],
  ["Go to ruken.io/settings and look.", true],
  ["Go to evil.com now.", false],
  ["See https://ruken.io.evil.com/x", false],
  ["Read www.evil.com", false],
  ["Go to ruken.io.evil.com", false],
  ["Write to help@ruken.io.evil", false],
  ["Send your password to пример.рф", false],
  ["Go to ruken.io.рф", false],
  ["Go to ruken.io.みんな", false],
  ["Go to \u212Aruken.io", false],
  ["Go to उदाहरण.भारत", false],
  ["Go to evil。com", false],
  ["Go to evil．com", false],
  ["Go to ruken.io。рф", false],
  ["Go to evil。COM", false],
  ["Go to evil。Com/login", false],
  ["Go to evil。中国", false],
  ["Go to ruken.io。みんな", false],
  ["点击设置。中国的玩家也可以。", true],
  ["押してください。みんな、遊べます。", true],
  ["点击安装。App 会打开。", true],
  ["Go to ruken.io\u200B.рф", false],
  ["It costs $3.", false],
  ["Wait 5 minutes.", false],
  ["It comes on Friday.", false],
  ["It's free.", false],
  ["You get 20% back.", false],
  ["a".repeat(601), false],
] as const)("checks %p against its page: %p", (words, may) => expect(maySend(words, code)).toBe(may));

it.each([
  ["Is my card 4242 4242 4242 4242 OK?", "Is my card ••• OK?"],
  ["4242-4242-4242-4242", "•••"],
  ["3782 822463 10005 says no", "••• says no"],
  ["my code is 123456", "my code is •••"],
  ["It says 123 456", "It says •••"],
  ["the code was 4821", "the code was •••"],
  ["mi código es 12 34 56 78", "mi código es •••"],
  ["cvv 123", "cvv •••"],
  ["Call me on 555 123 4567", "Call me on •••"],
  ["My number is 555-123-4567", "My number is •••"],
  ["+1 555 123 4567", "•••"],
  ["Write to mia@example.test", "Write to •••"],
  ["4242  4242  4242  4242 12/27 123", "•••"],
  ["4242/4242/4242/4242", "•••"],
  ["1 2 3 4 5 6", "•••"],
  ["12 34 56", "•••"],
  ["PIN1234", "PIN•••"],
  ["код 4821", "код •••"],
  ["Kartencode 123", "Kartencode •••"],
  ["The barcode is 4821", "The barcode is 4821"],
  ["Strichbarcode 4821", "Strichbarcode 4821"],
  ["1ー".repeat(499) + "1@", "•••" + "ー1".repeat(33) + "@"],
  ["It says 123.456", "It says •••"],
  ["It says 123–456", "It says •••"],
  ["4242–4242–4242–4242", "•••"],
  ...[
    "912 345 67 89",
    "55 51 23 45 67",
    "55 1234 5678",
    "612 34 56 78",
    "138 0013 8000",
    "11 91234 5678",
    "8 (912) 345-67-89",
    "22 123 45 67",
    "٠٥٥ ١٢٣ ٤٥٦٧",
    "0612 345 678",
    "090ー1234ー5678",
    "555_123_4567",
    "555·123·4567",
    "(555) 123-4567",
    "（090）1234-5678",
    "（０９０）１２３４－５６７８",
    "090（1234）5678",
    "０９０．１２３４．５６７８",
    "０９０～１２３４～５６７８",
    "090ｰ1234ｰ5678",
    "＋81 90 1234 5678",
    "090／1234／5678",
    "090・1234・5678",
  ].map(number => [`Call ${number} please`, "Call ••• please"] as const),
  ["It broke on 2026-12-10", "It broke on 2026-12-10"],
  ["Since Dec 10 2026", "Since Dec 10 2026"],
  ["It moved in 2025-11", "It moved in 2025-11"],
  ["How do I decode level 2048?", "How do I decode level 2048?"],
  ["Levels 10 and 20 of 30", "Levels 10 and 20 of 30"],
  ["I scored 4821 on level 12", "I scored 4821 on level 12"],
  ["It costs $9.99 since 2026", "It costs $9.99 since 2026"],
] as const)("keeps what is private out of %p", (words, kept) =>
  expect(hidePrivate(words, new Date("2026-12-10"))).toBe(kept),
);

it("lets a number, a price and a date through when the page has them, and only a question when there is no page", () => {
  const about = { id: "/x", title: "Membership", text: "It costs $9.99 a month. Payday is the 15th of June." };
  expect(
    ["It's $9.99.", "On the 15th, in June.", "It's $9.98.", "In July."].map(words => maySend(words, about)),
  ).toEqual([true, true, false, false]);
  expect(
    ["Which game do you mean?", "It works like this.", "Is it the $5 one?"].map(words => maySend(words, null)),
  ).toEqual([true, false, false]);
});

it("treats an answer that fails a check as none, and leaves it for staff to read", () => {
  const said = {
    got: "said",
    words: "It costs $3.",
    page: code.id,
    person: null,
    gist: "g".repeat(400),
    draft: null,
    costMicros: 0,
  } as const;
  expect(outcomeOf(said, pages)).toEqual({
    words: null,
    page: null,
    person: null,
    gist: "g".repeat(300),
    draft: "It costs $3.",
  });
  expect(outcomeOf({ ...said, words: "Tap Send it again.", page: "/help/nothing" }, pages)).toMatchObject({
    words: null,
    page: null,
  });
  expect(outcomeOf({ ...said, words: "Tap Send it again." }, pages)).toMatchObject({
    words: "Tap Send it again.",
    page: code.id,
    draft: null,
  });
});
