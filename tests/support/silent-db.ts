// A database that takes the connection and never says a word, as a hung Postgres or a dropped network does. The
// journeys serve one copy of the app over it, so /health is shown to answer within the budget however the database
// fails. Runs until the journeys stop it.
import { createServer, type Socket } from "node:net";

const port = Number(process.argv[2]);
if (!Number.isInteger(port)) throw new Error("Give the port to listen on.");
const held: Socket[] = [];
createServer((socket) => {
  held.push(socket);
  socket.on("error", () => {});
}).listen(port, "127.0.0.1");
