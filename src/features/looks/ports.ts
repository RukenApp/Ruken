/** What can be looked at. `message` is a private one between a player and a game's maker, and `handle` is a page's address. */
export type Kind =
  | "review"
  | "answer"
  | "talk"
  | "reply"
  | "message"
  | "name"
  | "line"
  | "link"
  | "handle"
  | "photo"
  | "banner"
  | "clip"
  | "game_picture"
  | "fan_clip";

/** The short words on somebody's page that are looked at by themselves. */
export type LabelKind = Extract<Kind, "name" | "line" | "handle" | "link">;

/** The pictures on somebody's page. Each one they pick has a check, and goes by its id. */
export type PictureKind = Extract<Kind, "photo" | "banner">;

/** What a maker puts in a game. A person sees each one before players do, so what our AI says of it is advice. Each goes by its file's id. */
export type FileKind = Extract<Kind, "clip" | "game_picture">;

/** Why, in the codes staff and people already have words for. */
export type Reason =
  "not_for_kids" | "sexual" | "violence" | "hateful" | "scam" | "private_info" | "other" | "other_game";

/**
 * What happens to a post once the Owner says it isn't harm: it shows again, it stays hidden for another reason, it was changed
 * before it was locked and stays as it is, it says the locked words again and stays up, or it was deleted and only our copy is left.
 */
export type Back = "up" | "down" | "edited" | "stays" | "kept";

/** Why nothing looks at new posts though the looks are on: our key or our credit was turned away, or there is no checker at all. */
export type Shut = "key" | "money" | "none";

/** What a look comes to. `owner` is possible harm to a child: the owner looks before anyone else. */
export type Word = { say: "owner" | "fine" } | { say: "bad" | "unsure"; reason: Reason };
