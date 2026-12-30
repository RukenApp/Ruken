import { expect, it } from "bun:test";
import { kinds } from "../../../src/features/games/kinds.ts";
import { rukenGames, rukenGameTiles } from "../../../src/features/games/ruken-games.ts";

it("lists Ruken's eight games once each, in kinds players can already look for", () => {
  expect(new Set(rukenGames.map(({ id }) => id)).size).toBe(8);
  expect(rukenGames).toHaveLength(8);
  const known = [...kinds.genres, ...kinds.moods];
  for (const { id, kinds: codes } of rukenGames) {
    expect(codes.length, id).toBeGreaterThan(0);
    for (const code of codes) expect(known, id).toContain(code);
  }
});

it("gives each one its kinds by name", () => {
  const tiles = rukenGameTiles("en");
  expect(tiles.map(({ id }) => id)).toEqual(rukenGames.map(({ id }) => id));
  expect(tiles.find(({ id }) => id === "rooftop-golf")).toEqual({
    id: "rooftop-golf",
    name: "Rooftop Golf",
    kinds: ["Sports", "Short levels"],
  });
});
