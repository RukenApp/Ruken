<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import type { MyLanguage, MyLine } from "../features/languages/languages.browser.ts";
  import { GameHome, LanguageLines, LanguagesRoom } from "../features/studio/studio.browser.ts";
  import { words as w } from "../lib/words/gamelanguages/en.ts";

  const { Story } = defineMeta({ title: "Studio/Languages" });
  const visit = () => undefined,
    game = { slug: "moss-runner", name: "Moss Runner" },
    room = { visit, ...game, ai: true };
  const home = { ...game, state: "live", everLive: true, sent: false, soon: null, parts: [], other: false };
  const ENGLISH = [
    ["about", "Run through the mossy hills. Can you reach the lighthouse before the storm?"],
    ["update_title", "Windy cliffs"],
    ["update", "Six new levels in the wind.\nHold on to your hat."],
    ["achievement", "Dry feet"],
    ["achievement_how", "Finish the marsh without touching water."],
  ] as const;
  const MOST = { about: 420, update_title: 90, update: 750, achievement: 60, achievement_how: 120 };
  /** The five lines in a language: what each is there, and whether our AI wrote it and the maker looked at it. */
  const lines = (said: readonly (string | null)[], by: MyLine["by"], seen: number): MyLine[] =>
    ENGLISH.map(([part, from], at) => ({
      from,
      part,
      most: MOST[part],
      to: said[at] ?? null,
      by,
      seen: at < seen && said[at] != null,
    }));
  const FRENCH = [
    "Cours à travers les collines moussues. Atteindras-tu le phare avant la tempête ?",
    "Falaises venteuses",
    "Six nouveaux niveaux dans le vent.\nTiens bien ton chapeau.",
    "Pieds secs",
    "Termine le marais sans toucher l'eau.",
  ];
  const SPANISH = [
    "Corre por las colinas cubiertas de musgo. ¿Llegarás al faro antes de la tormenta?",
    "Acantilados ventosos",
    "Seis niveles nuevos con viento.\nAgárrate el sombrero.",
    "Pies secos",
    "Termina el pantano sin tocar el agua.",
  ];
  const ARABIC = [
    "اركض عبر التلال المكسوة بالطحالب. هل تصل إلى المنارة قبل العاصفة؟",
    "منحدرات عاصفة",
    "ستة مستويات جديدة في الريح.",
    "أقدام جافة",
    "أكمل المستنقع دون أن تلمس الماء.",
  ];
  const one = (
    code: string,
    name: string,
    state: MyLanguage["state"],
    all: MyLine[],
    more: Partial<MyLanguage> = {},
  ): MyLanguage => ({
    id: code,
    code,
    name,
    live: state === "live",
    state,
    translating: false,
    aiFailed: false,
    lines: all,
    seen: "2026-12-28T12:00:00.000Z",
    ask: null,
    ...more,
  });
  const french = one("fr", "Français", "live", lines(FRENCH, "ai", 5)),
    spanish = one("es", "Español", "draft", lines(SPANISH, "ai", 2)),
    empty = one("de", "Deutsch", "draft", lines([], "maker", 0));
  const waiting = one(
      "ja",
      "日本語",
      "waiting",
      lines(["苔の丘を走ろう。", "風の崖", "新しいレベルが六つ。", "乾いた足", "水に触れずに沼を抜けよう。"], "ai", 5),
    ),
    arabic = one("ar", "العربية", "sent_back", lines(ARABIC, "ai", 5));
  const busy = one("ko", "한국어", "draft", lines([], "ai", 0), { translating: true }),
    partly = one(
      "it",
      "Italiano",
      "draft",
      lines(["Corri tra le colline.", null, null, "Piedi asciutti", null], "ai", 1),
      { aiFailed: true },
    );
  const ready = one(
    "pt-BR",
    "Português (Brasil)",
    "draft",
    lines(
      [
        "Corra pelas colinas.",
        "Penhascos com vento",
        "Seis fases novas.",
        "Pés secos",
        "Termine o pântano sem tocar na água.",
      ],
      "ai",
      5,
    ),
  );
  const fresh = {
      ...french,
      lines: french.lines.map((line, at) =>
        at === 1 || at === 2 ? { ...line, to: null, seen: false, by: "maker" as const } : line,
      ),
    },
    changed = { ...ready, live: true };
  const asked = { ...ready, ask: { by: "Leo", back: null } },
    returned = { ...ready, ask: { by: "Leo", back: { by: "Mia", words: "Say which marsh." } } };
  // The longest a line may be, with nowhere to break it.
  const long = {
    ...ready,
    lines: ready.lines.map((line, at) =>
      at === 0 ? { ...line, to: "Donaudampfschifffahrtsgesellschaft".repeat(12) } : line,
    ),
  };
  const why = "The words say something else than your English ones. It's in another language than you picked.";
</script>

<Story asChild name="home"><GameHome game={home} languages={{ on: 2, all: 4 }} /></Story>
<Story asChild name="home with none yet"><GameHome game={home} languages={{ on: 1, all: 1 }} /></Story>
<Story asChild name="home failed"><GameHome game={home} languages={null} /></Story>
<Story asChild name="room ready">
  <LanguagesRoom {...room} languages={[french, spanish, waiting, arabic, busy, partly, ready]} />
</Story>
<Story asChild name="room empty"><LanguagesRoom {...room} languages={[]} /></Story>
<Story asChild name="room without our AI"><LanguagesRoom {...room} ai={false} languages={[fresh, empty]} /></Story>
<Story asChild name="room failed"><LanguagesRoom {...room} languages={null} /></Story>
<Story asChild name="room of a game that is off"><LanguagesRoom {...room} languages={[french, spanish]} off /></Story>
<Story asChild name="room with ones for an Owner">
  <LanguagesRoom {...room} languages={[asked, { ...returned, id: "fr", code: "fr", name: "Français" }]} />
</Story>
<Story asChild name="adding one"><LanguagesRoom {...room} languages={[french, spanish]} adding /></Story>
<Story asChild name="adding one without our AI"><LanguagesRoom {...room} ai={false} languages={[]} adding /></Story>
<Story asChild name="lines to look over"><LanguageLines {...room} language={spanish} /></Story>
<Story asChild name="lines to write"><LanguageLines {...room} ai={false} language={empty} /></Story>
<Story asChild name="lines, writing one"><LanguageLines {...room} ai={false} language={empty} editing={1} /></Story>
<Story asChild name="lines our AI didn't finish"><LanguageLines {...room} language={partly} /></Story>
<Story asChild name="lines our AI is writing"><LanguageLines {...room} language={busy} /></Story>
<Story asChild name="lines all looked at"><LanguageLines {...room} language={ready} /></Story>
<Story asChild name="lines failed"><LanguageLines {...room} language={ready} sample={w.wrong.notSent} /></Story>
<Story asChild name="lines, long"><LanguageLines {...room} language={long} /></Story>
<Story asChild name="lines that wait"><LanguageLines {...room} language={waiting} /></Story>
<Story asChild name="lines sent back"><LanguageLines {...room} language={arabic} {why} inbox /></Story>
<Story asChild name="lines on the page"><LanguageLines {...room} language={french} /></Story>
<Story asChild name="lines on the page with new ones"><LanguageLines {...room} language={fresh} /></Story>
<Story asChild name="lines on the page with a change"><LanguageLines {...room} language={changed} /></Story>
<Story asChild name="lines taking it off"><LanguageLines {...room} language={french} ask="off" /></Story>
<Story asChild name="lines deleting it"><LanguageLines {...room} language={spanish} ask="remove" /></Story>
<Story asChild name="lines of a game that is off"><LanguageLines {...room} language={spanish} off /></Story>
<Story asChild name="lines for an Owner to say yes to"><LanguageLines {...room} language={asked} /></Story>
<Story asChild name="lines for someone who can edit"><LanguageLines {...room} language={ready} edits /></Story>
<Story asChild name="lines waiting for an Owner"><LanguageLines {...room} language={asked} edits /></Story>
<Story asChild name="lines sent back by an Owner"><LanguageLines {...room} language={returned} edits /></Story>
<Story asChild name="lines being checked, for someone who can edit">
  <LanguageLines {...room} language={waiting} edits />
</Story>
