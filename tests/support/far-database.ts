// A road to the test database on which trips can be counted. Everything the app asks before it goes quiet travels
// together, and every answer comes back together. So a question that waits for an answer is always a trip of its own,
// however busy the computer is. The app runs in this same process, so it has gone quiet once the process has gone round
// this many times with nothing more from it: no clock is read.
import { createServer, connect, type AddressInfo } from "node:net";

const QUIET_ROUNDS = 2000;

/** Counts the messages of these kinds in a stream of Postgres messages: a letter, a length, and the rest. */
function counter(kinds: string) {
  let rest = Buffer.alloc(0);
  return (chunk: Buffer) => {
    rest = Buffer.concat([rest, chunk]);
    let count = 0;
    while (rest.length >= 5 && rest.length > rest.readUInt32BE(1)) {
      if (kinds.includes(String.fromCharCode(rest[0]!))) count++;
      rest = rest.subarray(1 + rest.readUInt32BE(1));
    }
    return count;
  };
}

export async function farDatabase(url: string) {
  const near = new URL(url);
  let trips = 0;
  const server = createServer((app) => {
    const database = connect(Number(near.port || 5432), near.hostname);
    // Sync and Query ask Postgres to finish; ReadyForQuery says it has. Signing in comes first and is passed on as it is.
    const asked = counter("SQ"), finished = counter("Z");
    const sent: Buffer[] = [], answers: Buffer[] = [];
    let signedIn = false, waiting = 0;
    let asks = 0;
    function leave() {
      if (waiting > 0 || sent.length === 0) return;
      const all = Buffer.concat(sent.splice(0));
      waiting = asked(all);
      if (waiting > 0) trips++;
      database.write(all);
    }
    function whenQuiet(ask: number, rounds = QUIET_ROUNDS) {
      if (ask !== asks) return;
      if (rounds === 0) leave();
      else setImmediate(whenQuiet, ask, rounds - 1);
    }
    for (const socket of [app, database]) socket.setNoDelay().on("error", () => { app.destroy(); database.destroy(); });
    app.on("data", (chunk: Buffer) => {
      if (!signedIn) return void database.write(chunk);
      sent.push(chunk);
      whenQuiet(++asks);
    });
    database.on("data", (chunk: Buffer) => {
      const done = finished(chunk);
      if (!signedIn) {
        signedIn = done > 0;
        return void app.write(chunk);
      }
      answers.push(chunk);
      waiting -= done;
      if (waiting > 0) return;
      if (app.writable) app.write(Buffer.concat(answers.splice(0)));
      leave();
    });
    app.on("close", () => { asks++; database.end(Buffer.concat(sent.splice(0))); });
    database.on("close", () => app.destroy());
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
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
