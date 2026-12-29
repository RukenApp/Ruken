// The words of the page where makers add languages for their own game (slice 4b), and of the check on one by a person at Ruken.
// A language is always named as it calls itself: Français.
const lines = (n: number) => n === 1 ? "1 line" : `${n} lines`;

export const words = {
  locale: "en",
  title: "Languages",
  lede: "Players see your page in their language when you've added it.",
  add: "Add a language",
  english: { name: "English", line: "Your words · the page and the store", pill: "Original" },
  foot: { ai: "AI translations show only after you look them over. Each change is checked like any other.", own: "Players see a language once we've checked it. Each change is checked like any other." },
  tile: (on: number, all: number) => all === 1 ? "Your page in more languages" : `Page in ${on} of ${all} languages`,
  failed: "Your languages didn't load", connection: "Check your Wi-Fi or data, then try again.",
  gameOff: "Your game is off Ruken, so nobody can check this. Put the game back first.",
  state: { draft: "Not finished", waiting: "Waiting for a check", sent_back: "Sent back", live: "On the page" },
  row: {
    done: "All done · checked by you", translating: "Our AI is translating your page…", look: "Look it over", write: "Write it",
    ai: (n: number) => `Translated by AI · ${lines(n)} for you to look at`, blank: (n: number) => `${lines(n)} for you to write`,
    aiFailed: (n: number) => `Our AI didn't finish · ${lines(n)} for you to write`, fresh: (n: number) => `${n === 1 ? "1 new line isn't" : `${n} new lines aren't`} in this language yet`,
    seen: "All looked at by you", send: "All looked at by you · send it for a check", back: "Read why, then send it again",
  },
  card: {
    find: "Find a language", none: "No language by that name. Try another.",
    line: { ai: "Our AI translates your page. You look it over before players see it.", own: "You write each line. We check it before players see it." },
    yes: (name: string) => `Add ${name}`, pick: "Add a language", busy: "Adding",
  },
  look: {
    title: { ai: (name: string) => `Look over ${name}`, own: (name: string) => `Write ${name}` },
    ai: (done: number, all: number) => `Our AI wrote these. Fix anything that sounds wrong. ${done} of ${all} looked at.`,
    own: (done: number, all: number) => `Say each line the way players of your game would. ${done} of ${all} done.`,
    live: (all: number) => `On your page. ${all === 1 ? "The 1 line is" : `All ${all} lines`} looked at by you.`,
    liveNew: (n: number) => `On your page. ${n === 1 ? "1 new line isn't" : `${n} new lines aren't`} in it yet, so players read ${n === 1 ? "that one" : "those"} in English.`,
    waiting: "Waiting for a check. We'll tell you in your Studio inbox when it's checked.",
    right: "Looks right", change: "Change it", write: "Write it", wrote: "Written by you", nothing: "Nothing yet", save: "Save", cancel: "Cancel", saving: "Saving",
    says: (name: string, line: string) => `${name}: ${line}`,
    left: (n: number) => `${lines(n)} left to look at`, leftOwn: (n: number) => `${lines(n)} left to write`, send: "Send for a check", sending: "Sending",
    sent: (name: string) => `Sent. Players see ${name} once we've checked it.`, asked: "It's waiting for an Owner's OK. You can still change it.",
    again: "Ask our AI for the rest", aiFailed: "Our AI didn't finish. Write the lines that are missing, or ask it again.", why: "Why we sent it back",
  },
  off: {
    ask: (name: string) => `Take ${name} off your page?`, button: (name: string) => `Take ${name} off your page`,
    line: (name: string) => `Players who use ${name} see your page in English. What you wrote stays here, so you can add it again any time.`,
    yes: "Take it off", keep: "Keep it", busy: "Taking it off", done: (name: string) => `${name} is off your page`,
  },
  remove: { button: "Delete this language", change: "Delete your change", line: "You can't get back what you wrote.", keep: "Keep it" },
  wrong: {
    missing: "Your game isn't in that language yet.", pick: "Pick a language from the list.", twice: (name: string) => `Your game already has ${name}.`,
    nothing: "Your game says nothing to translate yet. Say what it's about first.", words: "Write it in plain letters.", empty: "Write this line first.",
    long: (most: number) => `Keep it to ${most} letters.`, changed: "This changed while you were here. Load the page again.", nothingToSend: "There's no change to send. Change it first.",
    left: (n: number) => `${lines(n)} left to look at.`, notSent: "Send your game for a check first.", often: "Our AI translated a lot for this game today. Write the lines yourself, or try again tomorrow.",
    noAi: "Our AI doesn't translate yet. Write the lines yourself.", notOn: "That language isn't on your page.", onlyTakeOff: "There's no change to delete. Take the language off your page instead.",
    failed: "That didn't work. Try again.", gameOff: "Your game is off Ruken. Put it back first.",
  },
  // The check by a person at Ruken.
  check: {
    english: "English", now: "Players read now",
    ask: (name: string) => `Read each line beside its English. Does the ${name} say the same, with nothing rude in it?`, count: (n: number) => n === 1 ? "1 line to check" : `${n} lines to check`,
  },
};
