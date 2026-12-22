import type { Decider } from "../../src/features/actions/actions.ts";

/** A staff press by someone, for a test about what the press does. */
export const pressBy = (actorId: string): Decider => ({ actorId, job: "checker", doneAlone: false, alone: async () => false });
