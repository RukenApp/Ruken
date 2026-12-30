export const ids = [
  "acode",
  "aforgot",
  "atries",
  "anewnum",
  "anemail",
  "account-paused",
  "astart",
  "apad",
  "what-does-ruken-cost",
  "mblack",
  "msent",
  "how-the-feed-works",
  "get-your-game-on-ruken",
  "github",
  "record-screen",
  "why-we-check-games",
  "mpaid",
  "web-game",
  "godot",
  "unity",
  "gamemaker",
  "bevy",
  "unreal",
] as const;

export function match(value: string): value is (typeof ids)[number] {
  return ids.some(id => id === value);
}
