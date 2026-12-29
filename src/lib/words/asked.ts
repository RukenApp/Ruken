// The language of whoever an answer goes to, for the rules that answer in words: the same rules run on the server for everybody and in
// the browser for one person. The server says whose request it is (src/lib/server/answering.ts), and a browser has its page's language.
// Nobody asked where a job or a test runs, and what is kept for others to read is written in English, whoever caused it.
// A staff room is in English whatever the page's language is, as its words are.
let read = () => typeof document === "undefined" || /^\/staff(?:\/|$)/.test(location.pathname) ? "en" : document.documentElement.lang;

export const asked = () => read();

/** Called once, by the server. */
export function askedBy(how: () => string) {
  read = how;
}

/** Words that are looked up each time one is used, so a rules file can name them once and still answer each person in their language. */
export function inAsked<T extends object>(pick: (language: string) => T): T {
  return new Proxy({} as T, { get: (_, key) => Reflect.get(pick(asked()), key) as unknown });
}
