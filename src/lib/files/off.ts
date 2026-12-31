import type { FileStore } from "./store.ts";

// A play pass works for a day, and the gate has no database to ask. So a game that staff took down has a mark beside its files,
// and the gate and the clips' own address look for it. No address serves the mark itself.
export const OFF = "off/";
export const offKey = (publicId: string) => OFF + publicId;
export const isOff = async (files: FileStore, publicId: string) => (await files.head(offKey(publicId))) !== null;
export const markOff = (files: FileStore, publicId: string) => files.put(offKey(publicId), new Uint8Array([1]));
