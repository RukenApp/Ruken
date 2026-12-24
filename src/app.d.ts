import type { PlayFrom } from "./features/play/play.browser.ts";
import type { HeldSession, Viewer, WaitingSession } from "./features/accounts/accounts.ts";
import type { Staff } from "./features/staff/staff.ts";
import type { Consent } from "./features/shell/consent.ts";
// The types SvelteKit gives every request. The Worker's bindings are read only by the composition root
// (src/lib/server/root.ts), which says which it expects.
import type { AppRoot as Root } from "./lib/server/root.ts";

declare global {
  namespace App {
    interface Error {
      message: string;
      gone?: { state: "gone"; name: string; maker: string; removed: boolean };
    }
    interface PageState {
      account?: boolean;
      fromClip?: boolean;
      fromPlay?: boolean;
      playFrom?: PlayFrom;
      shared?: boolean;
      revealed?: boolean;
      clipDeleted?: boolean;
    }
    interface Locals {
      /** What this request can ask of the outside world (the composition root). */
      root: Root;
      /** Fan address checked by the hook. Null for an unsigned or invalid request, absent outside that hook. */
      fanAddressUntil?: number | null;
      viewer: Viewer | null;
      /** The live staff session, or null. A staff role without one opens nothing. */
      staff: Staff | null;
      pendingDeletion: WaitingSession | null;
      /** A suspended person. `viewer` is null, so every read and press takes them for a stranger. */
      held: HeldSession | null;
      consent: Consent;
      /** Whose cookie choice this is: anyone signed in, also while held or leaving. It lets them do nothing but choose. */
      choiceOf: string | null;
    }
  }
}

export {};
