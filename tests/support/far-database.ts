// A road to the test database on which trips can be counted. Everything the app asks before it goes quiet travels
// together, over however many connections, and every answer comes back together. So a question that waits for an answer is always a trip of its own,
// however busy the computer is. The app runs in this same process, so it has gone quiet once the process has gone round
// this many times with nothing more from it: no clock is read.
import { createServer, connect, type AddressInfo, type Socket } from "node:net";

const QUIET_ROUNDS = 2000;

/** Where the last whole Postgres message in these bytes ends. A message is a letter, a length and the rest. */
function wholeMessages(bytes: Buffer) {
  let end = 0;
  while (bytes.length >= end + 5 && bytes.length > end + bytes.readUInt32BE(end + 1))
    end += 1 + bytes.readUInt32BE(end + 1);
  return end;
}

/** How many of these whole messages are of these kinds. */
function counted(messages: Buffer, kinds: string) {
  let count = 0;
  for (let at = 0; at < messages.length; at += 1 + messages.readUInt32BE(at + 1))
    if (kinds.includes(String.fromCharCode(messages[at]!))) count++;
  return count;
}

interface Link {
  readonly app: Socket;
  readonly database: Socket;
  readonly sent: Buffer[];
  readonly answers: Buffer[];
  signedIn: boolean;
  /** How many answers are still to come. */
  waiting: number;
}

export async function farDatabase(url: string) {
  const near = new URL(url);
  const links = new Set<Link>();
  let trips = 0,
    asks = 0;
  function leave() {
    const all = [...links];
    if (all.some(link => !link.signedIn || link.waiting > 0)) return;
    const asking = all
      .filter(({ sent }) => sent.length > 0)
      .map(link => ({ link, message: Buffer.concat(link.sent.splice(0)) }));
    // Sync and Query ask Postgres to finish; ReadyForQuery says it has.
    for (const { link, message } of asking) link.waiting = counted(message, "SQ");
    if (asking.some(({ link }) => link.waiting > 0)) trips++;
    for (const { link, message } of asking) link.database.write(message);
  }
  function whenQuiet(ask = ++asks, rounds = QUIET_ROUNDS) {
    if (ask !== asks) return;
    if (rounds === 0) leave();
    else setImmediate(whenQuiet, ask, rounds - 1);
  }
  const server = createServer(app => {
    const database = connect(Number(near.port || 5432), near.hostname);
    const link: Link = { app, database, sent: [], answers: [], signedIn: false, waiting: 0 };
    links.add(link);
    let rest = Buffer.alloc(0);
    for (const socket of [app, database])
      socket.setNoDelay().on("error", () => {
        app.destroy();
        database.destroy();
      });
    // Signing in comes first and is passed on as it is.
    app.on("data", (chunk: Buffer) => {
      if (!link.signedIn) return void database.write(chunk);
      link.sent.push(chunk);
      whenQuiet();
    });
    database.on("data", (chunk: Buffer) => {
      rest = Buffer.concat([rest, chunk]);
      const whole = wholeMessages(rest),
        done = counted(rest.subarray(0, whole), "Z");
      rest = rest.subarray(whole);
      if (!link.signedIn) {
        link.signedIn = done > 0;
        app.write(chunk);
        return whenQuiet();
      }
      link.answers.push(chunk);
      link.waiting -= done;
      if ([...links].some(({ waiting }) => waiting > 0)) return;
      for (const { app, answers } of links)
        if (answers.length > 0 && app.writable) app.write(Buffer.concat(answers.splice(0)));
      whenQuiet();
    });
    app.on("close", () => {
      links.delete(link);
      database.end(Buffer.concat(link.sent.splice(0)));
      whenQuiet();
    });
    database.on("close", () => app.destroy());
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const far = new URL(url);
  far.hostname = "127.0.0.1";
  far.port = String((server.address() as AddressInfo).port);
  return {
    url: far.href,
    /** The trips `work` makes. Opening the connection isn't counted. */
    async during(work: () => Promise<unknown>) {
      const before = trips;
      await work();
      return trips - before;
    },
    stop: () => server.close(),
  };
}
