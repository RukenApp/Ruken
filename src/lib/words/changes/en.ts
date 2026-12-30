// The words of an Owner's OK (slice 4b): what someone who can edit a studio's games changed, and an Owner's yes to it.
const who = (name: string | null) => name ?? "Someone";
const of = (name: string) => name + (/s$/i.test(name) ? "'" : "'s");

export const words = {
  locale: "en",
  /** Who changed it. Null is someone who left the team. */
  title: {
    page: (name: string | null, game: string) => `${who(name)} changed ${of(game)} page`,
    first: (name: string | null, game: string) => `${who(name)} wants to send ${game} for a check`,
    /** Nobody asked, or an Owner sent it back already. */
    new: (game: string) => `What's new in ${game}`,
    award: (name: string | null, award: string, game: string) => `${who(name)} wrote "${award}" for ${game}`,
    language: (name: string | null, language: string, game: string) => `${who(name)} added ${language} to ${game}`,
  },
  needs: "It needs your OK before we check it.",
  needsLine: "Needs an Owner's OK before we check it",
  look: "Look at it",
  page: {
    lede: "Look it over. Once you say yes, we check it before players see it.",
    back: "Your games",
    yes: "Yes, send it for a check",
    busy: "Sending",
    no: (name: string | null) => (name === null ? "Send it back" : `Send it back to ${name}`),
    before: "before",
    nothing: "before (nothing was taken out)",
    change: (name: string | null) => (name === null ? "the change" : `${of(name)} change`),
    empty: "Nothing yet",
    pictures: (n: number) => (n === 1 ? "1 new picture" : `${n} new pictures`),
    clips: (n: number) => (n === 1 ? "1 new clip" : `${n} new clips`),
    allPictures: "Pictures",
    allClips: "Clips",
    noPicture: "No picture any more",
    tells: "Your followers hear about it once it's out.",
    files: "New game files",
    clip: (n: number) => `Clip ${n}`,
    see: (n: number) => `Picture ${n}`,
    banner: "Banner picture",
    colours: "Colors and title font",
    post: (title: string) => `Update: ${title}`,
    getting: "This clip isn't ready to watch yet.",
    deal: "Say yes to the maker agreement first",
    failed: "That didn't go through. Check your Wi-Fi or data, then try again.",
  },
  sendBack: {
    title: (name: string | null) => (name === null ? "Send it back?" : `Send it back to ${name}?`),
    line: (name: string | null) =>
      name === null
        ? "Say what to change. Your team sees it on the game."
        : `Tell ${name} what to change. ${name} sees it in the Studio inbox.`,
    label: "What should change?",
    letters: (n: number, most: number) => `${n} of ${most} letters`,
    yes: "Send it back",
    busy: "Sending",
    done: (name: string | null) =>
      name === null ? "Sent back." : `Sent back to ${name}. ${name} sees why in the Studio inbox.`,
    /** In a team that sends no notes: for the Owner, and what whoever asked reads in place of one. */
    quiet: "Notes are off for this team, so tell them yourself what to change.",
    instead: "Notes are off for this team. Ask an Owner what to change.",
  },
  sent: "Sent for a check. We'll tell you in your Studio inbox.",
  /** For whoever changed it, on the game. */
  mine: {
    ask: "Ask an Owner to OK it",
    again: "Ask again",
    asked: "It's waiting for an Owner's OK. You can still change it.",
    unasked: "Players still see the old version. Ask an Owner when you're done.",
    by: (name: string) => `Changed by ${name}`,
    back: (name: string | null) => (name === null ? "An Owner sent it back" : `${name} sent it back`),
    files: "An Owner adds the game's files and the websites it uses.",
    checking: "Ruken is checking it now. You can change it again after that.",
    draftAsked: "It's waiting for an Owner's OK",
    awardAsked: "It's waiting for an Owner's OK. You can still change it.",
    up: "An Owner can take out what players already see.",
    unsent: "Saved. It waits with the other changes. Send them from the game's own screen in Studio.",
    saved: "Saved. Ask an Owner to OK it on the game's own screen in Studio.",
  },
  inbox: {
    back: (name: string | null, what: string) =>
      name === null ? `${what} was sent back` : `${name} sent back ${what}`,
    page: (game: string) => `${of(game)} page`,
    award: (award: string) => `"${award}"`,
    language: (language: string, game: string) => `${language} for ${game}`,
  },
  yourGames:
    "You can edit here: you change game pages, clips, updates, achievements, languages and talks, and an Owner OKs each change. Only an Owner adds a game.",
  wrong: {
    owner: "Only an Owner can do that.",
    checking: "Ruken is checking it now. You can change it again after that.",
    up: "Players already see that. Ask an Owner to take it out.",
    changed: "It changed while you were looking. Look at it again.",
    why: "Say what should change.",
    long: "Keep it to 300 letters.",
    gone: "Nothing here needs an Owner's OK now.",
    off: "An Owner took this game off Ruken, so only an Owner can change it now.",
    left: "You can't change this game any more.",
    award: "Look at what it says in Studio, and send it from there.",
    look: "Someone else on your team changed this game too. Look at what's new on the game in Studio, and send it from there.",
  },
  cli: {
    ok: (game: string) => `Sent ${game} for a check.`,
    back: "Sent back.",
    none: "Nothing in this studio needs an Owner's OK.",
    ownStudio: "You're working in your own studio, so nothing there needs an Owner's OK.",
  },
} as const;
