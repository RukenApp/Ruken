import type { Counted } from "../counts.ts";

// Every word a maker reads about extras, achievements and the Ruken kit, and the words of the check on them (Slice 9). The
// players' are in ../store. Prices, days and percents come in already written for the person's language.
const connection = "Check your Wi-Fi or data, then try again.";
const change = "Change";
const checked = "Changes are checked before players see them.";
const send = "Send for a check";
const asked = "We'll tell you in your Studio inbox when it's checked.";
const letters = (used: number, most: number) => `${used} of ${most} letters.`;
const step = (now: number, all: number) => `Question ${now} of ${all}`;

export const words = {
  copy: "Copy", change, connection, back: "Back", next: "Next", later: "Finish later", send, letters, step,
  failed: "That didn't work. Try again.", missing: "This isn't here.", wait: "Wait a minute and try again.",
  state: {
    draft: "Not finished", waiting: "Waiting for a check", sent_back: "Sent back", live: "Live", retired: "Retired",
    in_store: "In the store", over: "Season over", off: "Out of the store",
  },
  goOn: (question: number) => `go on from question ${question}`,
  store: {
    title: "Store", add: "Add an extra",
    line: (game: string) => `Things players can buy for ${game}. You can take one out of the store any time; everyone who bought it keeps it.`,
    empty: "Nothing in the store yet", emptyLine: "Sell extra levels, a new mode or a season pass. Players buy once and keep it.",
    tile: (selling: number, waiting: number) => `${selling} in the store${waiting ? ` · ${waiting} waiting for a check` : ""}`,
    noRefunds: "Players can't get refunds on extras, so we check each one before it goes in the store.",
    notOpen: "Players will see your store when buying opens.", ruken: "Your store is off while we look at reports.",
    gameOff: "Your game is off Ruken, so its store is too. Put the game back first.",
    failed: "Your store didn't load", sold: ((count) => `${count} sold`) as Counted, yours: (amount: string) => `${amount} to you after fees`, fresh: "new", unnamed: "No name yet", full: "A game can have 20 extras.",
    until: (day: string) => `until ${day}`,
  },
  kinds: {
    keep: { name: "Something to keep", line: "Levels, a mode, hats. Bought once, theirs for good." },
    pass: { name: "A season pass", line: "Everything you add until a day you pick. Bought once, never renews." },
  },
  extra: {
    kind: "What are you selling?", untilWhen: "Until which day?", otherDay: "Another day",
    passLine: (day: string) => `Everything you add until ${day} is in the pass. After that day, people who bought it keep it all.`,
    name: "What's it called?", nameHint: "Players see this name in your store.", code: "Its code:",
    says: "What do players get?", picture: "Add a picture", newPicture: "Change the picture", noPicture: "Remove the picture", none: "No picture",
    price: (name: string) => `How much is ${name}?`, youGet: (cut: string) => `You get about ${cut}`,
    cut: (cut: string, price: string) =>
      `You get about ${cut} from each ${price} sale. Card fees and tax come off first, then you keep 70%. You can change the price later.`,
    last: "Check it, then send", lastLine: "Players can't get refunds on extras, so a person checks it works before it goes in the store.",
    rows: { kind: "Kind", name: "Name", says: "What players get", picture: "Picture", price: "Price", lastDay: "Last day" },
    waiting: (name: string) => `${name} is waiting for a check`, asked, toStore: "Back to Store", checked, sentBack: "Why we sent it back", change: "Your change",
    off: "Take it out of the store", offAsk: (name: string) => `Take ${name} out of the store?`, offYes: "Take it out", offNo: "Keep it in",
    offLine: (count: number) => "Nobody new can buy it. " +
      (count === 0 ? "" : count === 1 ? "The person who bought it keeps it. " : `The ${count} people who bought it keep it. `) + "You can put it back any time.",
    offDone: (name: string) => `${name} is out of the store.`, on: "Put it back in the store",
    remove: "Delete this extra", removeAsk: "Delete this extra?", removeChange: "Delete this change", removeChangeAsk: "Delete this change?",
  },
  wrong: {
    kind: "Pick what you're selling.", lastDay: "Pick a day from today to a year from now.", name: "Give it a name of 1 to 40 letters.",
    code: "A code has small letters, numbers and dashes, up to 40.", codeUsed: "Your game already uses that code. Pick another name or code.",
    noCode: "This name has no letter from A to Z and no number to make a code from. Give it a code yourself, like frog-island.",
    codeSent: "Its code can't change after you send it for a check, because your game may use it.",
    says: "Say what players get, in up to 300 letters.", price: (prices: string) => `Pick one of these prices: ${prices}.`,
    noChange: "There's no change to delete. Use take-off to take this extra out of the store.",
    onlyRetire: "There's no change to delete. An achievement that was out can't be deleted, only retired.",
    notOut: "Nobody can earn this one yet, so delete it instead.", retired: "This one is retired, so it can't change.",
    how: "Say how to earn it, in up to 80 letters.", secret: "Is it a secret until a player earns it? Say yes or no.",
    unfinished: "Answer every question first.", nothingToSend: "There's no change to send. Change it first.", notSent: "Send your game for a check first.",
    changed: "This changed while you were here. Load the page again.",
  },
  achievements: {
    title: "Achievements", add: "Add an achievement", starting: "New achievement", line: "Your game tells Ruken when a player earns one. Copy its code into your game.",
    empty: "No achievements yet", emptyLine: "Give players something to aim for, like \"Grab 100 coins\". Your game tells Ruken when they get it.",
    closed: "You can't send achievements for a check yet. What you made is saved.",
    gameOff: "Your game is off Ruken, so nobody can check this. Put the game back first.",
    tile: (live: number, waiting: number) => `${live} live${waiting ? ` · ${waiting} waiting for a check` : ""}`,
    full: "A game can have 100 achievements. Retired ones don't count.", failed: "Your achievements didn't load", have: "have it", fresh: "New", secret: (name: string) => `Secret: ${name}`,
    secretLine: "Hidden until a player earns it", kept: "Players who have it keep it", how: "How your game tells Ruken",
    name: "What's it called?", code: "Its code:", codeLine: "Your game sends this when a player earns it.",
    earn: (name: string) => `How does a player earn "${name}"?`, earnHint: "Players see this under the name.",
    hide: (name: string) => `Keep "${name}" secret until a player earns it?`, hideYes: "Yes, keep it secret",
    hideYesLine: "Each player sees \"Hidden achievement\" until they earn it.", hideNo: "No, show it", hideNoLine: "Players see its name and how to get it.",
    share: (percent: string) => `${percent} of players have it.`, rows: { name: "Name", how: "How to earn it", secret: "Secret", code: "Code" },
    isSecret: "Yes, until a player earns it", isShown: "No, players see it", checked, asked, waiting: (name: string) => `${name} is waiting for a check`,
    retire: "Retire this achievement", retireAsk: (name: string) => `Retire ${name}?`,
    retireLine: "Players who have it keep it. Nobody new can earn it. You can't bring it back.", retireChange: "Your change to it is deleted too.", retireYes: "Retire it", retireNo: "Keep it",
    toRoom: "Back to Achievements", remove: "Delete this achievement", removeAsk: "Delete this achievement?", removeChange: "Delete this change", removeChangeAsk: "Delete this change?",
  },
  kit: {
    title: "Ruken kit", line: "Small pieces your game can use. Add one line, then use what you need.", guide: "Guide",
    guideTo: (piece: string) => `Guide: ${piece}`, tile: "Achievements, the buy card", tileClosed: "The buy card, pause and sound",
    failed: "What you set up didn't load", first: "Put it before your game's own script.", setUp: (count: number) => `${count} set up.`,
    achievements: "Your game sends one line when a player gets one.", card: "The buy card", cardLine: "Opens your store inside the game.",
    events: "Events for Numbers", eventsLine: "Tell us when a level starts and ends, to see where players stop.",
    lines: {
      earn: "Put this where a player earns it.", buy: "Put this on a buy button in your game. Ruken asks the player before they pay.",
      owns: "This is true once the player has it. It's false until Ruken answers, so ask each time you need to know.", event: "Put this where it happens.", stat: "Send a score or a time as a whole number.",
      onpause: "Stop your game while paused is true.", onmute: "Turn your sound off while muted is true. Ruken shows a Sound button once your game has this line.",
    },
    example: (code: string) => `${code} is an example. Put your own code there.`,
    awardCodes: "Find each achievement's code", extraCodes: "Find each extra's code", pauses: "Pause and sound",
    pause: "If your game doesn't stop when Ruken pauses it, it goes on behind the menu.",
    add: "Add one", stat: "A best score or time", event: "Something that happens", name: "What is it?",
    lower: "Lower is better", higher: "Higher is better", stop: "Stop it", stopped: "Stopped",
    full: "A game can have 20 stats and events, with the ones you stopped.", closed: "You can't add stats and events yet.",
    yours: "Your stats and events", better: "Which is better?", toOne: (does: string, name: string) => `${does}: ${name}`, stopAsk: (name: string) => `Stop ${name}?`,
    stopLine: "Nothing more is kept for it. Its numbers stay in Numbers, and you can start it again.", keep: "Keep it going", again: "Start it again",
  },
  numbers: {
    most: "Most earned", rarest: "Rarest", stats: "Best scores and times", events: "What happens in your game",
    people: (shown: string, n: number) => n === 1 ? "1 person" : `${shown} people`, times: (shown: string, n: number) => n === 1 ? "1 time" : `${shown} times`, middle: (value: string) => `The middle one is ${value}`,
    none: "Nothing yet", earned: "You earned", fees: "From extras, after fees",
  },
  // The check by a person at Ruken, and one game's store turned off.
  check: {
    extra: "Extra", achievement: "Achievement", language: "Language", edition: "Version", locked: "Locked", unlocked: "Unlocked", now: "In the store now", waiting: "Waiting",
    play: "Play it with the extra locked, then unlocked.", earn: "Earn it in the game. A note shows when the game sends the code.",
    editionPlay: "Play this version from the start. Look for anything its answers leave out.",
    editionRows: { says: "What players read", age: "Age", files: "Its files", content: "What they said is in it", scan: "What our scan found" },
    editionPlays: { live: "Its files are the ones players have now. Only its words or answers changed.", waiting: "Players don't have these files yet." },
    editionBytes: (size: string) => `${size} in all`, newFiles: "Its files",
    letInVersion: { new: (name: string) => `Let ${name} in? Players can pick it right away.`, change: (name: string) => `Let the changes to ${name} in? Players have them right away.` },
    plays: { live: "This is the version players have now.", waiting: "This is the version that waits for a check. The game isn't out yet." },
    // True of one that players can't see yet, too: its game may not be out, or its maker took it out of the store.
    letIn: { new: (name: string) => `Let ${name} in? Your yes counts right away.`, change: (name: string) => `Let the changes to ${name} in? Your yes counts right away.` },
    noKit: "This game doesn't use the Ruken kit.", why: "Why send it back?", note: "Tell the maker more", accepted: "Accepted.",
    returned: "Sent back. We told the maker.", reason: "Pick a reason.", old: "The maker changed this. Look at the new one.",
    noGame: "There's no version of this game to play, so it can't go in yet. Send it back, or wait for the game's files.",
    closed: "Ruken doesn't take achievements yet. This one can wait, or you can send it back.",
    over: "This season is already over. Send it back so its maker can pick a new last day.",
  },
  off: {
    title: "Store", go: "Turn its store off", ask: (game: string) => `Turn ${game}'s store off?`,
    line: (game: string, maker: string) => `Nobody can start buying ${game}'s extras until it's on again. A payment that has started can still finish. ` +
      `Players keep what they bought, and the game stays up. ` +
      `${maker} sees: "Your store is off while we look at reports."`,
    why: "Why?", by: (who: string, when: string) => `Store off · by ${who} · ${when}. Players keep what they bought.`, on: "Turn its store on",
  },
};
