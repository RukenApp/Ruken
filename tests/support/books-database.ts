// Makes the empty database of the journeys' second app (books-app.ts), unless a run before this one did. The migrations come after it.
import pg from "pg";
import { booksDatabase } from "./books-app.ts";

const journeys = process.env.TEST_DATABASE_URL;
if (!journeys) throw new Error("Journeys need one test database.");
const name = decodeURIComponent(new URL(booksDatabase(journeys)).pathname.slice(1));
const admin = new pg.Client({ connectionString: journeys });
await admin.connect();
try {
  const { rowCount } = await admin.query("SELECT FROM pg_database WHERE datname = $1", [name]);
  if (!rowCount) await admin.query(`CREATE DATABASE ${admin.escapeIdentifier(name)}`);
} finally {
  await admin.end();
}
