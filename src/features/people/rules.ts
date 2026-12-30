import type { Relation } from "./ports.ts";

export const LIMIT_PER_KIND = 1000;

export function readLimit(body: unknown): { on: boolean } | null {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length !== 1 ||
    !Object.hasOwn(body, "on") ||
    !("on" in body) ||
    typeof body.on !== "boolean"
  )
    return null;
  return { on: body.on };
}

type Read =
  | "page"
  | "pageContent"
  | "person"
  | "feed"
  | "gameSearch"
  | "follow"
  | "send"
  | "help"
  | "post"
  | "inbox"
  | "friendFace"
  | "yourTurn"
  | "follows"
  | "activity"
  | "replyToViewer"
  | "gamePage"
  | "library"
  | "play"
  | "studio"
  | "staff"
  | "count";

// For activity the reverse direction matters too. For replies the viewer here is the recipient.
export function hidden(relation: Relation & { restrictedBy?: boolean }, kind: Read): boolean {
  switch (kind) {
    case "gamePage":
    case "library":
    case "play":
    case "studio":
    case "staff":
    case "count":
      return false;
    case "page":
      return relation.blockedMe;
  }
  if (relation.blocked || relation.blockedMe) return true;
  switch (kind) {
    case "pageContent":
    case "gameSearch":
    case "follow":
    case "send":
    case "help":
      return false;
    case "activity":
      return relation.muted || !!relation.restrictedBy;
    case "replyToViewer":
      return relation.muted || relation.restricted;
    default:
      return relation.muted;
  }
}
