// The journeys' second copy of the app, over a database of its own. What two people on staff agree on about money (closing a month, payday, a
// cash-out) would change the books for every other journey, so the ones that press it have these books to themselves.

/** The port the copy listens on. */
export const BOOKS_PORT = 4179;
export const BOOKS_ORIGIN = `http://localhost:${BOOKS_PORT}`;

/** Its database: beside the journeys' own on the same server, with a name that says whose it is. Nothing while there is none, as when a unit test only reads the config. */
export function booksDatabase(journeys = process.env.TEST_DATABASE_URL ?? ""): string {
  if (!journeys) return "";
  const url = new URL(journeys);
  url.pathname += "_books";
  return url.href;
}
