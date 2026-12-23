import { systemClock } from "../../../lib/clock.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { healthOf } from "../../shell/health.ts";
import type { ServiceState, SetUpView, UpView } from "./set-up.browser.ts";

type Root = Pick<AppRoot, "askDatabase" | "ai" | "pictures" | "links">;
const STATES = { off: "resting", fake: "practice", local: "rules", vendor: "working" } as const satisfies Record<string, ServiceState>;

/** How each part of Ruken is now. Only the database is asked. The rest say which kind of service answers, and never a key. */
export async function upNow({ askDatabase, ai, pictures, links }: Root): Promise<UpView> {
  const { body } = await healthOf(askDatabase), of = ({ name }: { name: keyof typeof STATES }) => STATES[name];
  return { checkedAt: systemClock.epochMs(), services: { site: "working", database: body.ok ? "working" : "down",
    decisions: of(ai.decisions), writer: of(ai.writer), pictures: of(pictures), links: of(links) } };
}

export const setUpRoom = async (root: Root): Promise<SetUpView> => ({ up: await upNow(root) });
