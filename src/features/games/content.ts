import { pickWords } from "../../lib/words/index.ts";
import { inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError, text } from "./fields.ts";
import type { Held } from "./held.ts";
import type { Age, Mark } from "./page.ts";

const words = inAsked(pickMakerWords);
const ages = inAsked(language => pickWords(language).gamePage.ages);

export const CONTENT = {
  fighting: { none: 3, cartoon: 3, realistic: 12, blood: 16 },
  scary: { none: 3, little: 3, very: 16 },
  language: { none: 3, mild: 12, strong: 16 },
  drugs: { none: 3, drinking: 12, drugs: 16 },
  nudity: { none: 3, nudity: 16, sex_or_nudity: 18, explicit: "refused" },
  gambling: { none: 3, play: 16, real: "refused" },
  jokes: { none: 3, some: 12 },
  lootBoxes: { none: 3, yes: 16 },
} as const;
type Topic = keyof typeof CONTENT;
export type ContentAnswers = { [T in Topic]: keyof (typeof CONTENT)[T] };
const topics = Object.keys(CONTENT) as Topic[];

export function ageFrom(answers: ContentAnswers): Exclude<Age, "age_7"> | "refused" {
  let floor = 3;
  for (const topic of topics) {
    const choices: Record<string, number | "refused"> = CONTENT[topic];
    const answer = answers[topic];
    if (typeof answer !== "string" || !Object.hasOwn(choices, answer)) throw new GameError(words.questions.invalid);
    const age = choices[answer]!;
    if (age === "refused") return age;
    floor = Math.max(floor, age);
  }
  return floor === 18 ? "age_18" : floor === 16 ? "age_16" : floor === 12 ? "age_12" : "age_3";
}

export function contentMarks(age: Age, answers: ContentAnswers): Mark[] {
  if (age !== "age_18") return [];
  const marks: Mark[] = [];
  if (answers.nudity !== "none") marks.push("sex_or_nudity");
  if (answers.fighting === "blood") marks.push("gore");
  if (answers.drugs === "drugs") marks.push("drugs");
  return marks.length ? marks : ["none"];
}

/** What is in a game, each by its name, from answers as they are kept: null before there are any. */
export const contentTopics = (answers: unknown) => {
  const said = (answers ?? {}) as Partial<ContentAnswers>;
  return topics.filter(topic => said[topic] && said[topic] !== "none").map(topic => words.content.topics[topic]);
};

/** Whether a rating that waits says something else than the answers about what's in the game do. */
export const isOtherRating = (
  { heldAgeRating, heldContentMarks }: Pick<Held, "heldAgeRating" | "heldContentMarks">,
  content: Pick<ReturnType<typeof contentFrom>, "ageRating" | "contentMarks">,
) =>
  !!heldAgeRating &&
  (heldAgeRating !== content.ageRating ||
    heldContentMarks.length !== content.contentMarks.length ||
    heldContentMarks.some(mark => !content.contentMarks.includes(mark)));

export function contentFrom(value: unknown, note: unknown = "") {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new GameError(words.questions.invalid);
  const answers = value as ContentAnswers;
  const ageRating = ageFrom(answers);
  if (ageRating === "refused")
    throw new GameError(
      answers.nudity === "explicit" ? words.content.explicit : words.content.gambling,
      400,
      "whats-in",
    );
  const contentNote = text(note);
  if ([...contentNote].length > 100) throw new GameError(words.content.longNote);
  const contentAnswers = Object.fromEntries(topics.map(topic => [topic, answers[topic]])) as ContentAnswers;
  return { contentAnswers, contentNote, ageRating, contentMarks: contentMarks(ageRating, answers) };
}

export function contentLine(answers: ContentAnswers, note: string) {
  const { ageRating } = contentFrom(answers, note);
  return [
    ages[ageRating],
    ...topics
      .map(t => answers[t])
      .filter(a => a !== "none")
      .map(answer => words.content.choices[answer]),
    note,
  ]
    .filter(Boolean)
    .join(" · ");
}
