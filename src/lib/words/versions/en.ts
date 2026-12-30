import { agoIn } from "../relative-time.ts";

// Every word a maker reads about sending a .zip and about the versions of a game (Slice 4b). How long ago comes in as whole days.
const connection = "Check your Wi-Fi or data, then try again.";
const didntSend = "It didn't send. " + connection;
const many = (n: number, one: string) => (n === 1 ? "1 " + one : `${n} ${one}s`);
const span = (days: number) =>
  days < 7
    ? many(days, "day")
    : days < 30
      ? many(Math.floor(days / 7), "week")
      : days < 365
        ? many(Math.floor(days / 30), "month")
        : many(Math.floor(days / 365), "year");
const ago = (days: number) => (days < 1 ? "today" : span(days) + " ago");

export const words = {
  ago,
  zip: {
    computer: "On my computer",
    hint: "Drop in a .zip with an index.html inside.",
    limit: "Up to 500 MB. It must start in a web browser.",
    pick: "Pick a .zip",
    drop: "or drop it here",
    sending: (name: string) => `Sending ${name}`,
    progress: (sent: string, all: string) => `${sent} of ${all}`,
    opening: "Opening it…",
    stop: "Stop",
    done: "Sent. It starts.",
    change: "Change",
    another: "Pick another",
    retry: "Try again",
    failed: "It didn't send",
    failedLine: connection,
    big: (size: string) => `It's ${size}`,
    bigLine: "Games are up to 500 MB. Make it smaller, then pick it again.",
    refused: "We can't use this .zip",
    noIndex: "There's no index.html in it. Put index.html in the top folder of the .zip, then pick it again.",
    notZip: "Pick a file that ends in .zip.",
    broken: "We couldn't open that .zip. Make it again, then pick it again.",
    locked: "That .zip has a password. Make one without a password, then pick it again.",
    link: (path: string) => `${path} is a link to another file. Put the file itself in the .zip, then pick it again.`,
    lfs: (path: string) =>
      `${path} is stored with Git LFS, so the file itself isn't in the .zip. Put the file in, then pick it again.`,
    expired: "That took too long to send. Pick the .zip again.",
  },
  send: {
    title: "New version",
    line: "Send your newest files. Players keep the version they have until we've checked the new one.",
    have: "Players have",
    newest: (label: string) => `Newest on GitHub, becomes ${label}`,
    ago: agoIn("en", "just now"),
    noGit: (label: string) => `No GitHub linked. Drop in a .zip with an index.html inside. It becomes ${label}.`,
    git: "GitHub isn't answering right now. You can still send your newest files.",
    post: "Post it in What's new",
    postLine: "When it goes out, your game page says:",
    change: "Change the words",
    postTitle: "Title",
    body: "What's new",
    letters: (n: number, of: number) => `${n} of ${of} letters.`,
    send: "Send it for a check",
    sending: "Sending…",
    retry: "Try again",
    failed: didntSend,
    needZip: "Pick the .zip with your newest files first.",
  },
  list: {
    title: "Versions",
    line: "Every version you sent. Try one, send one, or go back to an old one in one tap.",
    send: "Send the newest",
    tile: (label: string) => `Players have ${label}`,
    tileNone: "Send a new one, or go back",
    named: (label: string, name: string) => `${label} · "${name}"`,
    first: (label: string) => `${label} · First version`,
    live: "Live",
    waiting: "Waiting for a check",
    waits: (days: number) => `Sent ${ago(days)} · waiting for a check`,
    has: (days: number, size: string) =>
      days < 1 ? `Players have this · since today · ${size}` : `Players have had this for ${span(days)} · ${size}`,
    before: (days: number, size: string) => `${ago(days)[0]!.toUpperCase()}${ago(days).slice(1)} · ${size}`,
    unused: (days: number, size: string) => `Sent ${ago(days)} · players never had it · ${size}`,
    sentBack: (days: number) => `Sent back ${ago(days)}`,
    again: "Send again",
    try: "Try it",
    back: "Go back to this",
    forward: "Go forward to this",
    one: "Once you send a new version, the old one shows here so you can go back to it.",
    note: "Saves keep working when you go back. Each version stays for a year.",
    askBack: (label: string) => `Go back to ${label}?`,
    askForward: (label: string) => `Go forward to ${label}?`,
    ask: (label: string, from: string, back: boolean) =>
      `Players get ${label} right away. It was checked before, so it doesn't wait for us. You can go ${back ? "forward" : "back"} to ${from} again any time.`,
    yesBack: (label: string) => `Go back to ${label}`,
    yesForward: (label: string) => `Go forward to ${label}`,
    keep: (label: string) => `Keep ${label}`,
    now: (label: string) => `Players have ${label} again.`,
    failedBack: (label: string) => `Didn't go back. Players still have ${label}.`,
    failedForward: (label: string) => `Didn't go forward. Players still have ${label}.`,
  },
  notReady: "Players can't have that version again without a check. Send its files as a new version.",
};
