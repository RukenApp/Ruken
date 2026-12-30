/** Ruken's own apps say what they are before a page's code runs (apps/phone, apps/desktop). A browser says nothing. */
export interface RukenApp {
  readonly kind: "phone" | "computer";
  readonly system: "android" | "ios" | "mac" | "windows" | "linux";
  readonly version: string;
  /** The page runs behind the phone's clock and battery, so it keeps clear of them itself (src/app.html). */
  readonly behindClock?: true;
}
declare global {
  interface Window {
    readonly rukenApp?: RukenApp;
  }
}

/** The app this page is open in. None in a browser, and none on the server, which can't tell. */
export const inApp = (): RukenApp | undefined => globalThis.window?.rukenApp;
