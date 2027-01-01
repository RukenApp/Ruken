// The Press kit's pictures of Ruken, all of ruken.io itself. `node scripts/press-screens.ts` takes them again and writes the day here.

/** The day they were taken, as 2026-12-22. */
export const TAKEN = "2027-01-01";

/** Each size they are taken at, and the size the page shows. The file to keep has `sharp` times as many dots each way as the screen. */
export const devices = {
  computer: { screen: { width: 1440, height: 900 }, sharp: 2, small: { width: 1120, height: 700 } },
  phone: { screen: { width: 390, height: 844 }, sharp: 3, small: { width: 585, height: 1266 } },
} as const;
export type Device = keyof typeof devices;

/** What each one shows. The script has their addresses. Nothing on them needs an account, so a reporter can open the same ones. */
const pages = ["home", "feed", "game", "maker"] as const;
export type Pictured = (typeof pages)[number];

export type Screen = `${Pictured}-${Device}`;
export const screens = (Object.keys(devices) as Device[]).flatMap(device =>
  pages.map((page): Screen => `${page}-${device}`),
);

/** The file someone keeps, in static/press. */
export const fileOf = (name: Screen) => `ruken-${name}.jpg` as const;
