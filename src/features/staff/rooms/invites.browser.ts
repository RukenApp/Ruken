/** How many people one link can let in. */
export const PLACES = [1, 5, 10, 25] as const;

export interface InviteRow {
  token: string;
  /** The whole address, ready to send. */ link: string;
  places: number;
  used: number;
  madeAt: string;
  off: boolean;
}
/** Someone who joined without an invite. No handle while they haven't picked their name. */
export interface WaitingRow {
  id: string;
  name: string;
  handle: string | null;
  since: string;
}
export interface InvitesView {
  /** Nobody can join without one now. */
  only: boolean;
  /** How many wait, and the first of them to have joined. */
  n: number;
  waiting: WaitingRow[];
  /** The newest first. */
  links: InviteRow[];
}
