// Ask us to look again (staff spec, section 4.3), as the person who asks and the server both read it.

/** What a player can ask about. A maker asks about a game in the Studio. */
export const APPEAL_KINDS = [
  "hold",
  "strike",
  "page",
  "photo",
  "banner",
  "link",
  "name",
  "line",
  "review",
  "answer",
  "talk",
  "reply",
  "message",
  "fan_clip",
] as const;
export type AppealKind = (typeof APPEAL_KINDS)[number];
/** Every kind staff look at again. */
export const LOOK_KINDS = [...APPEAL_KINDS, "game"] as const;
export type LookKind = (typeof LOOK_KINDS)[number];
/** The kinds a person has more than one of, so an ask says which. The server finds what was decided about it. */
export const APPEALS_BY_ID: readonly AppealKind[] = [
  "strike",
  "link",
  "review",
  "answer",
  "talk",
  "reply",
  "message",
  "fan_clip",
];
/** `open` can be asked, `asked` waits, and `kept` was looked at with the call kept. A changed call leaves nothing to ask about. */
export type AppealState = "open" | "asked" | "kept";
export const APPEAL_LONGEST = 500;
