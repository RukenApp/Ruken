export const QUESTIONS = ["name", "line", "files", "clips", "about", "kind", "facts", "whats-in", "when"] as const;
export type QuestionId = (typeof QUESTIONS)[number];
export interface Answers {
  name: string;
  oneLine: string | null;
  hasFiles: boolean;
  encodedClips: number;
  pictures: number;
  about: string | null;
  genres: string[];
  moods: string[];
  playerModes: string[];
  playsOffline: boolean | null;
  contentAnswers: unknown;
  releaseAnswered: boolean;
}

export function isAnswered(question: QuestionId, game: Answers) {
  switch (question) {
    case "name":
      return !!game.name;
    case "line":
      return !!game.oneLine;
    case "files":
      return game.hasFiles;
    case "clips":
      return game.encodedClips > 0 && game.pictures >= 3;
    case "about":
      return game.about !== null;
    case "kind":
      return game.genres.length + game.moods.length > 0;
    case "facts":
      return !!game.playerModes.length && game.playsOffline !== null;
    case "whats-in":
      return !!game.contentAnswers;
    case "when":
      return game.releaseAnswered;
  }
}

export const firstUnanswered = (game: Answers) => QUESTIONS.find(q => !isAnswered(q, game)) ?? null;
export const counterOf = (question: QuestionId) => ({ n: QUESTIONS.indexOf(question) + 1, of: QUESTIONS.length });
export const questionBefore = (question: QuestionId) => QUESTIONS[QUESTIONS.indexOf(question) - 1] ?? null;

const parts = {
  name: "name",
  line: "one_line",
  files: "files",
  clips: "pictures",
  about: "about",
  kind: "kind",
  facts: "facts",
  "whats-in": "age_rating",
  when: "release",
  websites: "other_websites",
  upright: "upright_video",
  wide: "wide_video",
} as const;
export const partOf = (question: keyof typeof parts) => parts[question];
export type Part = ReturnType<typeof partOf> | "plays_on" | "updates" | "page_look";
