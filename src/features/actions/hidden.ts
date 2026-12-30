import type { Hidden } from "./ports.ts";

/** How a hidden post reads to whoever wrote it: `down` once a person decided that, and `checking` until then. False is one that shows. */
export const hiddenAs = ({
  hiddenAt,
  hiddenById,
}: {
  hiddenAt: Date | null;
  hiddenById: string | null;
}): Hidden | false => !!hiddenAt && (hiddenById ? "down" : "checking");
