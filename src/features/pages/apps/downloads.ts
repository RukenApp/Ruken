// The files Get the apps gives out, before any app store has them. A file is listed only once that very file has been built and run on the
// kind of device it is for (docs/superpowers/app-downloads.md), and a device with none is told to use its browser. The files are in R2.

export const SYSTEMS = ["mac", "windows", "linux", "android", "iphone"] as const;
export type System = (typeof SYSTEMS)[number];

export interface Download {
  /** What the person's file is called, and its address after `/apps/get/`. */
  file: string;
  version: string;
  bytes: number;
  /** The file's own SHA-256, so what we give out can be checked against what was tried. */
  sha256: string;
}

export const downloads: Partial<Record<Exclude<System, "iphone">, Download>> = {
  mac: {
    file: "Ruken-mac.dmg",
    version: "0.1.0",
    bytes: 5_260_533,
    sha256: "3954768445f558ea89df25dc6be16ae028098dbc3f4767f3bf05911400981256",
  },
  windows: {
    file: "Ruken-windows.exe",
    version: "0.1.0",
    bytes: 2_182_259,
    sha256: "f67f67a99ca8503a31f7845fa4be67a8288a7211d96c532bcfbd67ffc0e3b6a1",
  },
  linux: {
    file: "Ruken-linux.deb",
    version: "0.1.0",
    bytes: 3_956_802,
    sha256: "97040ae3b8154e787340454272780713c1416bd7ef9662485544f7b5fd22c28f",
  },
  android: {
    file: "Ruken-android.apk",
    version: "0.1.0",
    bytes: 1_025_532,
    sha256: "792f372695353a3a230081b6f0ca44271e6b23cbc60b4a895db8536ab678d974",
  },
};

/** Where the file is kept. A new version is a new key, so a file that is out never changes. */
export const keyOf = ({ version, file }: Download) => `apps/${version}/${file}`;

export const downloadNamed = (file: string, offered = downloads) =>
  Object.values(offered).find(one => one.file === file);

export const isSystem = (word: string | null): word is System => (SYSTEMS as readonly (string | null)[]).includes(word);

/** The device a browser says it is on, or null. An iPad says it is a Mac, so the page looks again once it can ask about touch. */
export function systemOf(userAgent: string): System | null {
  if (/iPhone|iPad|iPod/.test(userAgent)) return "iphone";
  if (/Android/.test(userAgent)) return "android";
  if (/CrOS/.test(userAgent)) return null;
  if (/Windows NT/.test(userAgent)) return "windows";
  if (/Macintosh/.test(userAgent)) return "mac";
  return /Linux|X11/.test(userAgent) ? "linux" : null;
}

/** A size as a person reads it: whole megabytes, and never 0. */
export const megabytes = (bytes: number) => Math.max(1, Math.round(bytes / 1_000_000));
