// A database that takes the connection and never says a word, as a hung Postgres or a dropped network does. The
// journeys serve one copy of the app over it, so /health is shown to answer within the budget however the database
// fails. `node tests/support/silent-db.ts <port> <command…>` listens, then runs the command (the app) and lives
// exactly as long as it does, so the listener never outlives the journeys and keeps no port held.
import { spawn } from "node:child_process";
import { createServer, type Socket } from "node:net";

const [portWord, ...command] = process.argv.slice(2);
const port = Number(portWord);
if (!Number.isInteger(port) || command.length === 0) throw new Error("Give the port to listen on, then the command to run.");
const held: Socket[] = [];
const server = createServer((socket) => {
  held.push(socket);
  socket.on("error", () => {});
}).listen(port, "127.0.0.1", () => {
  const app = spawn(command.join(" "), { shell: true, stdio: "inherit" });
  const stop = () => app.kill("SIGTERM");
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
  app.on("exit", (code) => {
    for (const socket of held) socket.destroy();
    server.close();
    process.exit(code ?? 0);
  });
});
