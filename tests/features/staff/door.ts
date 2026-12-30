import { hashPassword } from "better-auth/crypto";
import { accessRows } from "../../../src/features/staff/repository.ts";
import { seal } from "../../../src/features/staff/seal.ts";
import { codeAt } from "../../../src/features/staff/totp.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { staffSealKey } from "../../../src/lib/server/keys.ts";
import { createSinkMailer } from "../../../src/lib/server/mail.ts";
import { createFakeTexter } from "../../../src/lib/server/text.ts";
import { empty } from "../../support/empty.ts";
import { TestClock } from "../../support/test-clock.ts";
import type { TestDatabase } from "../accounts/database.ts";

type Role = "owner" | "head_curator" | "curator" | "moderator" | "support" | "finance";
type Job = "owner" | "lead" | "checker" | "help" | "money" | "read_only";
const authSecret = "test-secret-long-enough-for-better-auth";
export const origin = "http://localhost:5173",
  password = "eight123",
  key = staffSealKey(authSecret),
  MINUTE = 60_000;
export const secret = new TextEncoder().encode("a secret of 20 bytes");

/** The door on an empty database, and people to stand at it. */
export async function openDoor({ prisma: db }: TestDatabase) {
  await empty(db, "User", "StaffRecord", "RateLimit", "SignInGuard");
  // The routes read the real clock, so the test's own starts there too.
  const clock = new TestClock(new Date().toISOString());
  const rows = accessRows(clock, db);
  const root = {
    auth: { baseURL: origin, secret: authSecret, production: false },
    mailer: createSinkMailer(),
    texter: createFakeTexter(),
    runInBackground: () => {},
    placeOf: () => ({ city: null, country: null }),
    staff: { sealKey: key },
    jobs: { secret: "the jobs secret" },
  } as unknown as App.Locals["root"];
  const handle = databasePerRequest(
    () => db,
    () => {},
  );
  let numbers = 0;

  /** Six numbers from the app everyone here has, this many 30-second steps from now. */
  const code = (steps = 0) => codeAt(secret, clock.epochMs() + steps * 30_000);
  type Who = { userId: string; sessionId: string };
  const signIn = async (who: Who, typed?: string) =>
    rows.signIn(who.userId, who.sessionId, typed ?? (await code()), key);

  return {
    db,
    clock,
    rows,
    root,
    code,
    signIn,
    /** Runs what reaches the request's own database, as the site's code does. */
    async inside<T>(work: () => Promise<T>): Promise<T> {
      let answer!: T;
      await handle({
        event: {} as never,
        resolve: async () => {
          answer = await work();
          return new Response();
        },
      });
      return answer;
    },
    /** A member with a session made now. A role is from before the portal, a job is a `StaffMember` row. */
    async person(id: string, staff: { role?: Role; job?: Job; app?: boolean } = {}) {
      const phone = "+1312555010" + numbers++,
        sessionId = id + "-session",
        at = new Date(clock.epochMs());
      await db.user.create({
        data: {
          id,
          name: "Name of " + id,
          email: id + "@example.test",
          phoneNumber: phone,
          phoneNumberVerified: true,
          sessions: {
            create: { id: sessionId, token: id + "-token", expiresAt: new Date(at.getTime() + 864e5), createdAt: at },
          },
          accounts: { create: { accountId: id, providerId: "credential", password: await hashPassword(password) } },
          ...(staff.role && { staffAssignments: { create: { role: staff.role } } }),
          ...(staff.job && { staffMember: { create: { job: staff.job, addedAt: at, addedById: "owner" } } }),
          ...(staff.app && {
            staffCodeApp: { create: { ...(await seal(key, id, secret)), confirmedAt: at, madeAt: at } },
          }),
        },
      });
      return { userId: id, sessionId, phone, name: "Name of " + id, handle: id };
    },
    /** The same account signed in to Ruken a second time, as someone with only its password could be. */
    async memberSession<P extends Who>(who: P, id: string): Promise<P> {
      const at = clock.epochMs();
      await db.session.create({
        data: { id, userId: who.userId, token: id, createdAt: new Date(at), expiresAt: new Date(at + 864e5) },
      });
      return { ...who, sessionId: id };
    },
    async signedIn(who: Who) {
      const result = await signIn(who);
      if (result.outcome !== "in") throw new Error(result.outcome);
      return result.token;
    },
    /** The next number up, which no step near this one has. */
    wrongCode: async () => String((Number(await code()) + 1) % 1_000_000).padStart(6, "0"),
    lines: async () =>
      (await db.staffRecord.findMany({ select: { action: true, actorId: true } }))
        .map(({ action, actorId }) => action + " " + actorId)
        .sort(),
  };
}
export type Door = Awaited<ReturnType<typeof openDoor>>;
