import { agoIn } from "../relative-time.ts";
// The words of a studio's own rooms and of a game's history (slice 4b): who changed what, what it was before, and undoing it.
const of = (name: string) => name + (/s$/i.test(name) ? "'" : "'s");

export const words = {
  locale: "en", ago: agoIn("en", "just now"),
  /** The studio's own page, with its rooms beside Your games. */
  rooms: {
    back: "Your games", studio: (people: number, games: number) => `Your studio · ${people === 1 ? "just you" : `${people} people`} · ${games === 1 ? "1 game" : `${games} games`}`,
    tile: "Your studio", tileLine: "team, helpers and history", tileOwn: "AI helpers, keys and history", team: "Team", start: "Just you · start a studio with a team",
    asked: (names: string, n: number) => n ? `${names} · ${n === 1 ? "1 invite" : `${n} invites`} waiting` : names,
    helpers: "AI helpers and keys", keys: (n: number) => n === 0 ? "No keys yet" : n === 1 ? "1 key" : `${n} keys`, github: "versions from GitHub", history: "History", historyLine: "What changed, by who",
  },
  page: {
    title: "History", lede: "What anyone changed in your games, newest first. An Owner can undo most of them.", ledeOwn: "What changed in your games, newest first. You can undo most of them.",
    kept: "We keep each change for a year. Languages and the versions players pick aren't in here yet.", empty: "No changes yet", emptyLine: "What you or your team change shows up here.", emptyOwn: "What you change shows up here.",
    see: "See it", undo: "Undo", undone: "Undone", more: "Show more", moreFailed: "That didn't load. Check your Wi-Fi or data, then try again.",
    seeOf: (title: string) => `See it: ${title}`, undoOf: (title: string) => `Undo: ${title}`,
  },
  /** `who` is a name or "You", and `what` is what they did. */
  who: { you: "You", left: "Someone who left the team", yours: "Your AI helper", of: (name: string) => `${of(name)} AI helper`, using: (key: string) => `using "${key}"`, github: "GitHub" },
  parts: {
    name: "name", one_line: "one line", about: "About", kind: "kind of game", facts: "good to know", other_websites: "websites", files: "game files", age_rating: "age rating",
    release: "release day", page_look: "page colors", banner: "banner", clips: "clips", pictures: "pictures",
  },
  did: {
    part: (game: string, part: string) => `changed ${of(game)} ${part}`, noBanner: (game: string) => `took the banner off ${of(game)} page`,
    news: { added: (title: string) => `wrote the update "${title}"`, changed: (title: string) => `changed the update "${title}"`, gone: (title: string) => `deleted the update "${title}"` },
    extra: {
      added: (name: string) => `added ${name || "an extra"} to the store`, changed: (name: string) => `changed ${name || "an extra"}`, price: (name: string) => `changed ${name ? of(name) : "an extra's"} price`,
      gone: (name: string) => `deleted ${name || "an extra"}`, off: (name: string) => `took ${name} out of the store`, on: (name: string) => `put ${name} back in the store`,
    },
    award: { added: (name: string) => `added the achievement "${name}"`, changed: (name: string) => `changed the achievement "${name}"`, gone: (name: string) => `deleted the achievement "${name}"`, off: (name: string) => `retired the achievement "${name}"` },
    sent: (version: string | null, game: string) => version ? `sent version ${version} of ${game}` : `sent ${game} for a check`,
    used: (version: string, back: boolean) => `went ${back ? "back" : "forward"} to version ${version}`,
    state: { draft: (game: string) => `added ${game}`, taken_off: (game: string) => `took ${game} off Ruken`, live: (game: string) => `put ${game} back on Ruken`, thrown_away: (game: string) => `deleted ${game}` },
    joined: "joined the team", undid: (whose: string, what: string) => `undid ${whose} ${what}`, yourOwn: "your", their: (name: string) => of(name), nobodys: "the",
    /** What was undone, in few words: "Leo's About change". */
    change: { extra: (name: string) => `${name || "extra"} change`, price: (name: string) => `${name || "extra"} price change`, award: (name: string) => `"${name}" change`, news: (title: string) => `"${title}" change`, part: (part: string) => `${part} change` },
  },
  line: {
    ok: (who: string) => who === "You" ? "you said yes" : `${who} said yes`, checked: "checked by Ruken", waits: "players don't have it yet", role: (role: string) => role, team: "change this in Team",
    arrow: (before: string, after: string) => `${before} → ${after}`,
  },
  seen: { before: "before", after: "after", empty: "Nothing yet", gone: "Deleted", done: "Done", game: "Game", inStore: "In the store", outOfStore: "Out of the store", title: (change: string) => change[0]!.toUpperCase() + change.slice(1), name: "Name", words: "What it says", price: "Price", lastDay: "Last day", how: "How to earn it", secret: "Secret", yes: "Yes", no: "No", update: "Update", colours: "Colors and title font", own: "Ruken's own colors" },
  undo: {
    ask: (change: string) => `Undo ${change}?`, now: "What was there before shows to players right away. Going back needs no check. Your team sees it in History.",
    nowOwn: "What was there before shows to players right away. Going back needs no check.",
    unsent: "Players never got this change, so nothing changes for them.", check: "What was there before waits on the game until you send it for a check. Players keep what they have until then.",
    yes: "Undo it", keep: "Keep it", busy: "Undoing", failed: "That didn't undo. Check your Wi-Fi or data, then try again.",
    done: "It's back to what it was.", waits: "It's back to what it was. Send it for a check from the game's own screen.",
  },
  wrong: {
    newer: "This was changed again since, so it can't be undone from here. Undo the newest change first, or change it on the game.",
    sendYourself: "This key can change your games, but not send them for a check. Look at what's new in Studio, and send it from there.", many: "Wait a minute and try again.", closed: "We can't find that.",
  },
  cli: { row: (id: number | null, title: string, line: string, undo: boolean) => `${id === null ? "" : `#${id} `}${title}\n    ${line}${undo ? " · can be undone" : ""}`, none: "No changes yet.", undone: "It's back to what it was. If players had the change, send the game for a check." },
} as const;
