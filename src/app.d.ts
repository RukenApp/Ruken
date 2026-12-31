import type { PlayFrom } from "./features/play/play.browser.ts";
import type { HeldSession, Team, Viewer, WaitingSession } from "./features/accounts/accounts.ts";
import type { Staff } from "./features/staff/staff.ts";
import type { Hidden } from "./lib/hidden.ts";
import type { Using } from "./features/studios/studios.ts";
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
    interface PageData {
      /** What the tab says, on a page that has no head of its own. */
      tabName?: string;
      /** The studio this page was opened as, or null for the person themselves. */
      using?: Using | null;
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
      /** Who the request acts for: whoever is signed in, or a studio they are on the team of where it opens that studio's work. */
      viewer: Viewer | null;
      /** Whoever is signed in, always. */
      person: Viewer | null;
      /** The studio that `viewer` is, or null while it is the person. */
      studio: Team | null;
      /** The studio they use Ruken as on this phone or computer, or null while they use it as themselves. `viewer` is it only where that counts. */
      using: Team | null;
      /** The features that are off for the person. `root.hides` has more of them where `viewer` is the studio in use. */
      hides: ReadonlySet<Hidden>;
      /** The live staff session, or null. A staff role without one opens nothing. */
      staff: Staff | null;
      pendingDeletion: WaitingSession | null;
      /** A suspended person. `viewer` is null, so every read and press takes them for a stranger. */
      held: HeldSession | null;
      /** Someone who joined without an invite and isn't let in yet. `viewer` is null, so every read and press takes them for a stranger. */
      waiting: Viewer | null;
      /** Someone under 18, or whose age isn't known, while Ruken is 18+. `viewer` is null, so every read and press takes them for a stranger. */
      young: { userId: string; sessionId: string } | null;
      /** Signed in with a phone number alone, while none gets a code. */
      needsEmail: boolean;
      /** Joined before Ruken kept which Terms they agreed to, or before the ones that hold now. */
      needsTerms: boolean;
      consent: Consent;
      /** Whose cookie choice this is: anyone signed in, also while held or leaving. It lets them do nothing but choose. */
      choiceOf: string | null;
    }
  }
}

export {};
