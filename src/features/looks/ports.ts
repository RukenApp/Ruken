/** What can be looked at. `help` is a private message, and `handle` is a page's address. */
export type Kind = "review" | "answer" | "talk" | "reply" | "help" | "name" | "line" | "link" | "handle" | "photo" | "banner";

/** Why, in the codes staff and people already have words for. */
export type Reason = "not_for_kids" | "sexual" | "violence" | "hateful" | "scam" | "private_info" | "unsafe" | "other";

/** What a look comes to. `owner` is possible harm to a child: the owner looks before anyone else. */
export type Word = { say: "owner" | "fine" } | { say: "bad" | "unsure"; reason: Reason };
