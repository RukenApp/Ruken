import { systemClock, type Clock } from "../../lib/clock.ts";
import { inAsked } from "../../lib/words/asked.ts";
import { pickWords } from "../../lib/words/index.ts";
import { isTheirs, type Viewer } from "../accounts/accounts.ts";
import { reportRepository } from "./repository.ts";

export const REPORT_REASONS = [
  "child_harm",
  "private_picture",
  "danger",
  "sexual",
  "gambling",
  "ads",
  "violence",
  "hateful",
  "scam",
  "copied",
  "broken",
  "other",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
/** What can't wait: staff see these before everything else. */
const URGENT: readonly string[] = ["child_harm", "private_picture", "danger"];
export const isUrgent = (reports: readonly { reason: string }[]) =>
  reports.some(({ reason }) => URGENT.includes(reason));
export interface ReportInput {
  reason: ReportReason;
  note: string | null;
}
export const NOTE_MAX = 500;

const words = inAsked(language => pickWords(language).moderation);
/** For staff, who read English. */
export const REASON_WORDS = pickWords("en").moderation.reasons;

export function readReport(body: unknown): ReportInput | { problem: string } {
  const fields = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const reason = REPORT_REASONS.find(value => value === fields.reason);
  if (!reason) return { problem: words.pick };
  const raw = fields.note ?? "";
  if (typeof raw !== "string" || raw.includes("\0")) return { problem: words.unreadable };
  const note = raw.trim();
  if ([...note].length > NOTE_MAX) return { problem: words.tooLong(NOTE_MAX) };
  return { reason, note: note || null };
}

const hour = 60 * 60_000;
export const REPORT_LIMITS = {
  rules: [
    { name: "hour", rule: { max: 10, windowMs: hour } },
    { name: "day", rule: { max: 30, windowMs: 24 * hour } },
  ],
};

interface ReportedForReview {
  game: string;
  name: string;
  state: string;
  count: number;
  reports: { reason: string; note: string | null; at: string }[];
}

export function createReports(repository: ReturnType<typeof reportRepository>, clock: Clock, limits = REPORT_LIMITS) {
  return {
    mine: repository.mine,
    withdraw: repository.withdraw,
    async save(
      viewer: Parameters<typeof isTheirs>[0] & { userId: string },
      game: { id: string; makerUserId: string },
      input: ReportInput,
    ) {
      const { userId } = viewer;
      if (isTheirs(viewer, game.makerUserId)) return "own" as const;
      for (const { name, rule } of limits.rules) {
        const limit = await repository.limiter.hit(`api:report:${name}:${userId}`, rule);
        if (!limit.allowed) return { limited: limit.retryAfterSeconds };
      }
      return repository.save(userId, game.id, input, new Date(clock.epochMs()));
    },
    async forReview() {
      const rows = await repository.forReview();
      const byGame = new Map<string, ReportedForReview>();
      for (const row of rows) {
        const entry = byGame.get(row.game.id) ?? {
          game: row.game.slug,
          name: row.game.name,
          state: row.game.state,
          count: 0,
          reports: [],
        };
        entry.count += 1;
        entry.reports.push({
          reason: REASON_WORDS[row.reason],
          note: row.note,
          at: row.changedAt.toISOString(),
        });
        byGame.set(row.game.id, entry);
      }
      // Map keeps the order games were first met (newest report first), so a stable sort keeps that among equal counts.
      return [...byGame.values()].sort((a, b) => b.count - a.count);
    },
  };
}

export async function myGameReport(viewer: Viewer, slug: string, rows = reportRepository(systemClock)) {
  const game = await rows.visibleGame(slug, viewer);
  if (!game) return 404;
  if (isTheirs(viewer, game.makerUserId)) return 403;
  return {
    mine: () => rows.mine(viewer.userId, game.id),
    withdraw: () => rows.withdraw(viewer.userId, game.id),
  };
}

export async function saveReport(viewer: Viewer, slug: string, input: ReportInput, clock: Clock = systemClock) {
  const repository = reportRepository(clock);
  const game = await repository.visibleGame(slug, viewer);
  if (!game) return "missing" as const;
  return createReports(repository, clock).save(viewer, game, input);
}
