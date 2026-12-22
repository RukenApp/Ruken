import { error, type RequestEvent } from "@sveltejs/kit";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { createChecks } from "../../checks/checks.ts";
import { GameError, slugProblem } from "../../games/games.ts";

const words = pickMakerWords("en").checks;
export const noStore = { "cache-control": "no-store" };
export type StaffEvent = Pick<RequestEvent, "locals" | "params">;
export type Access = { checks: ReturnType<typeof createChecks>; userId: string; slug: string };

export function access({ locals, params }: StaffEvent): Access {
  const slug = params.slug;
  if ((slug !== undefined && slugProblem(slug)) || !locals.viewer) throw new GameError(words.missing, 404);
  return { checks: createChecks(locals.root), userId: locals.viewer.userId, slug: slug ?? "" };
}

export async function staffLoad<T>(event: StaffEvent & Pick<RequestEvent, "setHeaders">, read: (access: Access) => Promise<T>) {
  event.setHeaders(noStore);
  try {
    return await read(access(event));
  } catch (cause) {
    if (cause instanceof GameError) error(cause.status, cause.message);
    throw cause;
  }
}
