export type LimitKind = "block" | "mute" | "restrict";

export type Relation = {
  blocked: boolean;
  blockedMe: boolean;
  muted: boolean;
  restricted: boolean;
};

export type Apart = {
  apart: ReadonlySet<string>;
  muted: ReadonlySet<string>;
  restrictedBy: ReadonlySet<string>;
};

export type FriendsSee = { playing: boolean; played: boolean; earned: boolean };
