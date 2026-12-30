export interface Friend {
  handle: string;
  name: string;
  photoKey: string | null;
}

export interface Send {
  game: string;
  to: string[];
}

export type ReadSent = (
  viewer: Pick<import("../accounts/accounts.browser.ts").Viewer, "userId" | "ageBand">,
) => Promise<{ gameId: string; _count: number }[]>;
