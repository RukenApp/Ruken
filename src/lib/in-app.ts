/** Ruken's own apps say what they are before a page's code runs (apps/phone, apps/desktop). A browser says nothing. */
export interface RukenApp {
  readonly kind: "phone" | "computer";
  readonly system: "android" | "ios" | "mac" | "windows" | "linux";
  readonly version: string;
}
declare global {
  interface Window { readonly rukenApp?: RukenApp }
}

/** The app this page is open in. None in a browser, and none on the server, which can't tell. */
export const inApp = (): RukenApp | undefined => globalThis.window?.rukenApp;
