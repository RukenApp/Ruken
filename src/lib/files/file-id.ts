/**
 * The id of a clip or a picture of a game, from its key: the game's own id and the file's. A record refuses digits that could be a phone
 * number, and none can start one behind the letter between the two.
 */
export function fileIdOf(key: string) {
  const [, game, name] = key.split("/");
  return game + "x" + name!.split(/[-.]/).at(-2)!;
}
