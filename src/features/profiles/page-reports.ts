import { readReport, REPORT_LIMITS } from "../games/games.ts";
import type { PageReport } from "./ports.ts";
import { profileRepository } from "./repository.ts";

export function readPageReport(body: unknown): PageReport | null {
  const input = readReport(body);
  if ("problem" in input) return null;
  const { reason, note } = input;
  switch (reason) {
    case "sexual":
    case "hateful":
    case "scam":
    case "copied":
    case "other":
      return { reason, note };
    default:
      return null;
  }
}

export async function pageReports(userId: string, handle: string, rows = profileRepository()) {
  const target = await rows.target(handle);
  if (!target) return 404;
  const pageUserId = target.userId;
  if (pageUserId === userId) return 403;
  if ((await rows.relationTo(userId, pageUserId)).blockedMe) return 404;
  return {
    mine: () => rows.mine(userId, pageUserId),
    withdraw: () => rows.withdraw(userId, pageUserId),
    async save(input: PageReport) {
      for (const { name, rule } of REPORT_LIMITS.rules) {
        const limit = await rows.limiter.hit(`api:page-report:${name}:${userId}`, rule);
        if (!limit.allowed) return { limited: limit.retryAfterSeconds };
      }
      // Taken down since the page was read.
      return (await rows.save(userId, pageUserId, input)) ? null : 404;
    },
  };
}
