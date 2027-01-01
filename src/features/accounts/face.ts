import type { Clock } from "../../lib/clock.ts";
import { isAdultOn } from "./age.ts";

/** What says whether a person's photo shows beside their name. */
export const FACE = {
  status: true,
  adultOn: true,
  makerPage: { select: { name: true, photoKey: true, listed: true } },
} as const;

/** The address of a person's photo, for anyone who reads their name: only a grown-up's, and only while their account and their page are up. */
export function faceOf(
  person: {
    status: string;
    adultOn: Date | null;
    makerPage: { photoKey: string | null; listed: boolean } | null;
  },
  clock: Clock,
): string | null {
  const page = person.makerPage;
  return person.status === "active" && page?.listed && page.photoKey && isAdultOn(person.adultOn, clock)
    ? "/media/" + page.photoKey
    : null;
}
