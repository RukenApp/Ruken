// The words of moving a game someone already has into a studio of theirs (slice 4b).
export const words = {
  locale: "en",
  title: "Move a game to a studio",
  back: "Your games",
  /** The way there, on Your games: from their own, and from a studio. */
  row: "Move a game to a studio",
  bring: "Move one of your games here",
  line: "Players keep their saves, and its reviews and followers stay. A game that is out stays out.",
  which: "Which game?",
  where: "Which studio?",
  what: "What changes",
  changes: {
    owners:
      "The studio's Owners can change everything about it and read the questions players sent you. The rest of the team can see its numbers, and people who can edit can change its page.",
    page: "Its page says the studio made it. People who follow you stay with you, and what you wrote in its talks keeps your name. The people you blocked don't stay blocked from it.",
    history:
      "Its history comes along, so Owners and people who can edit see what was changed and by whom. Keys for your own games stop opening it, and the studio's keys can.",
    github: "If its files come from GitHub, connect GitHub in the studio before you send new ones.",
  },
  go: "Move it",
  busy: "Moving",
  ask: (game: string, studio: string) => `Move ${game} to ${studio}?`,
  askLine: "It belongs to the studio from then on. You can't move it back.",
  keep: "Keep it where it is",
  moved: "Moved. The game is here now.",
  /** Why a game stays where it is, under its name. */
  stays: {
    waiting: "We're checking it now. You can move it once that's done.",
    down: "Ruken took it down, so it can't move.",
    money: "It has made money, and we can't move that yet.",
  },
  noGames: "You have no games of your own to move.",
  noStudio: "You need a studio first. Start one, then come back here.",
  start: "Start a new studio",
} as const;
