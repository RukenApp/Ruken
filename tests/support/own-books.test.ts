import { expect, test } from "bun:test";
import { booksToEmpty } from "./own-books.ts";

test("the money journeys empty only a local database of their own", () => {
  expect(booksToEmpty("postgresql://a:b@localhost:5432/journeys")).toBe(
    "postgresql://a:b@localhost:5432/journeys_books",
  );
  for (const url of [
    "",
    "postgresql://a:b@db.example.com/journeys",
    "postgresql://a:b@localhost:5432/",
    "postgresql://a:b@localhost/journeys?host=db.example.com",
  ])
    expect(() => booksToEmpty(url)).toThrow("need a local test database");
});
