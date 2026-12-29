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

export const downloads: Partial<Record<Exclude<System, "iphone">, Download>> = {};

/** Where the file is kept. A new version is a new key, so a file that is out never changes. */
export const keyOf = ({ version, file }: Download) => `apps/${version}/${file}`;

export const downloadNamed = (file: string, offered = downloads) => Object.values(offered).find(one => one.file === file);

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
