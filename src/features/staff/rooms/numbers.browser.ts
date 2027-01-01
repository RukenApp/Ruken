/** How Ruken as a whole is doing, for the Owner. A month is 28 days, so each has the same weekdays in it. */
export interface NumbersView {
  players: { day: number; week: number; month: number; monthBefore: number };
  /** `all` is every account there is now, `waiting` those still on the wait list. */
  joined: { week: number; month: number; monthBefore: number; all: number; waiting: number };
  /** Of the people whose first play was that many days ago or more, in the last 90 days, how many played that day again. */
  back: { days: number; of: number; came: number }[];
  /** Per person and day played, this month. Null before anybody has. */
  minutes: number | null;
  clips: { shown: number; watched: number; tapped: number };
  games: { live: number; makers: number; out: number };
  /** The last eight weeks, oldest first, each ending at this hour of the day. */
  weeks: { from: string; joined: number; players: number; plays: number }[];
}
