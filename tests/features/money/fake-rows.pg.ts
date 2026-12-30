import { afterAll, beforeAll, expect, it } from "bun:test";
import pg from "pg";
import { payoutsOf, takingsOf, taxFormsOf } from "../../../src/features/money/adapters.ts";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase, sql: pg.Client, handle: ReturnType<typeof databasePerRequest>;
const inside = async (work: () => Promise<void>) => {
  await handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
};
const root = { auth: { production: false, secret: "synthetic", baseURL: "https://example.test" } };
const takings = takingsOf(root),
  payouts = payoutsOf(root),
  taxForms = taxFormsOf(root);

beforeAll(async () => {
  database = await startTestDatabase();
  handle = databasePerRequest(
    () => database.prisma,
    () => {},
  );
  sql = new pg.Client({ connectionString: database.url });
  await sql.connect();
  // One of each on each side of midnight in Chicago as March 2027 ends: 05:00 on 1 April in UTC.
  await sql.query(`
    INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now() FROM unnest(ARRAY['maker','player','new']) AS id;
    INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g','testorbit2','test-orbit','maker','Orbit',now());
    INSERT INTO "GameExtra" (id,"gameId",code,kind,name,says,"priceCents",version,position,"acceptedAt","updatedAt")
      SELECT id,'g','hat-'||id,'keep','Hat','A hat',499,1,n,now(),now() FROM (VALUES ('march',0),('april',1)) AS e(id,n);
    INSERT INTO "ExtraCheckout" (id,"userId","extraId","extraVersion","priceCents",provider,"providerSessionId",state,"openedAt","paidAt")
      SELECT 'c-'||id,'player',id,1,499,'fake','s-'||id,'paid',now(),now() FROM unnest(ARRAY['march','april']) AS id;
    INSERT INTO "ExtraPurchase" (id,"userId","extraId","gameId","makerUserId","checkoutId",provider,"providerPaymentId","priceCents","boughtAt")
      SELECT 'p-'||id,'player',id,'g','maker','c-'||id,'fake','sale-'||id,499,at::timestamptz FROM (VALUES ('march','2027-04-01T04:59:59Z'),('april','2027-04-01T05:00:00Z')) AS e(id,at);
    INSERT INTO "MembershipCharge" (id,"userId",provider,"providerPaymentId",cents,"periodStart","periodEnd","paidAt")
      SELECT id,'player','fake','charge-'||id,999,at::timestamptz,at::timestamptz+interval '30 days',at::timestamptz FROM (VALUES ('march','2027-03-01T06:00:00Z'),('february','2027-03-01T05:59:59Z')) AS e(id,at);
    INSERT INTO "MembershipRefund" (id,"chargeId","userId",cents,at) VALUES ('r','february','player',999,'2027-03-02T12:00:00Z');
    INSERT INTO "MoneyIn" (id,kind,"sourceId","paymentId","gameId","makerUserId",period,cents,"taxCents","feeCents","makersCents","rukenCents",rules,at)
      VALUES ('in','extra','p-march','sale-march','g','maker','2027-03',499,0,44,319,136,1,now());
    INSERT INTO "MoneyDispute" (id,"providerDisputeId","moneyInId",cents,"feeCents",reason,"respondBy","openedAt") VALUES ('d','dispute-1','in',499,1500,'fraud',now(),'2027-03-20T12:00:00Z');
    INSERT INTO "PayoutWay" (id,"userId",kind,token,last4,country,"addedAt") VALUES ('old','maker','bank','fake-bank','1111','US','2027-01-01'),('back','maker','bank','fake-bank:back-early','4417',NULL,'2027-02-01');
    INSERT INTO "PayoutWay" (id,"userId",kind,address,network,last4,"addedAt") VALUES ('wallet','maker','usdc','So1anadead','solana','dead','2027-03-01');
    INSERT INTO "RukenWay" (id,kind,token,last4,"byId",at) VALUES ('ruken','bank','fake-bank:stuck','0001','staff',now());
    INSERT INTO "PayoutPerson" ("userId","check",tax) VALUES ('maker','passed','fix');
    INSERT INTO "PayRun" (id,kind,period,state,"askId",count,"totalCents","listHash","startsOn","createdById","createdAt")
      VALUES ('march','makers','2027-04','approved','ask',1,100,'h','2027-04-15','staff',now()),('cash','ruken','2027-04','approved','ask-2',1,100,'h','2027-04-15','staff',now());
    INSERT INTO "Payout" (id,"runId","userId","wayId",cents,"sentCents",state,"providerId","createdAt")
      VALUES ('o','march','maker','back',100,100,'sending',NULL,now()),('gone','march','player','purged',100,100,'sent','x',now()),('own','cash',NULL,'ruken',100,100,'sending',NULL,now());
    INSERT INTO "PayoutWay" (id,"userId",kind,token,last4,"addedAt") VALUES ('shy','new','bank','fake-bank:unsure','2222',now());
    INSERT INTO "PayRun" (id,kind,period,state,"askId",count,"totalCents","listHash","startsOn","createdById","createdAt") VALUES ('may','makers','2027-05','approved','ask-3',1,100,'h','2027-05-17','staff',now());
    INSERT INTO "Payout" (id,"runId","userId","wayId",cents,"sentCents",state,"createdAt") VALUES ('shy','may','new','shy',100,100,'sending',now());
  `);
}, 60_000);
afterAll(async () => {
  await sql?.end();
  await database?.stop();
});

it("reports each thing in the Chicago month it happened, and a refund by the payment it gave back", () =>
  inside(async () => {
    const report = await takings.report(toMonth("2027-03"));
    expect(Array.isArray(report) && report.toSorted((a, b) => (a.id < b.id ? -1 : 1))).toEqual([
      { id: "charge-february", kind: "refund", cents: 999 },
      { id: "charge-march", kind: "payment", cents: 999 },
      { id: "dispute-1", kind: "dispute", cents: 499 },
      { id: "sale-march", kind: "payment", cents: 499 },
    ]);
    expect(await takings.report(toMonth("2027-04"))).toEqual([{ id: "sale-april", kind: "payment", cents: 499 }]);
    expect(await takings.report(toMonth("2027-05"))).toEqual([]);
  }));

it("holds what the ledger says it holds, and nothing before the first entry", () =>
  inside(async () => {
    expect(await payouts.held()).toEqual({ readyCents: 0, comingCents: 0, owedCents: 0 });
    await sql.query(`
    INSERT INTO "LedgerPeriod" (period) VALUES ('2027-03');
    INSERT INTO "JournalEntry" (id,"idempotencyKey",period,kind,"linesHash") VALUES ('e','extra:p-march','2027-03','payment','h');
    INSERT INTO "JournalLine" (id,"entryId",account,amount) VALUES ('1','e','coinflow:held',455),('2','e','studios:2027-03',-319),('3','e','platform:revenue:extras',-136)`);
    expect(await payouts.held()).toEqual({ readyCents: 455, comingCents: 0, owedCents: 0 });
  }));

it("knows a person by the newest bank they gave, and nobody else", () =>
  inside(async () => {
    expect(await payouts.person("maker")).toEqual({
      check: "passed",
      bank: { token: "fake-bank:back-early", last4: "4417", country: "US" },
    });
    expect(await payouts.person("player")).toEqual({ check: "none", bank: null });
    expect([await taxForms.state("maker"), await taxForms.state("player")]).toEqual([
      { state: "fix" },
      { state: "none" },
    ]);
  }));

it("finds a payout by the way it was listed with: a person's, Ruken's own, or one that is gone", () =>
  inside(async () => {
    expect(await payouts.find("o")).toMatchObject({ status: "returned", reason: "bank" });
    expect(await payouts.find("own")).toMatchObject({ status: "stuck" });
    expect(await payouts.find("gone")).toMatchObject({ status: "paid" });
    expect(await payouts.find("nobody's")).toEqual({ none: true });
  }));

it("is unsure on the first try and sure on the second, by the calls that were written down", () =>
  inside(async () => {
    const wrote = (id: string, answer: string) =>
      sql.query(`INSERT INTO "PayoutCall" (id,"payoutId",what,answer,at) VALUES ($1,'shy','send',$2,now())`, [
        id,
        answer,
      ]);
    const send = () => payouts.send({ key: "shy", person: "new", to: { bank: "fake-bank:unsure" }, cents: 100 });
    await wrote("1", "asking");
    expect(await send()).toEqual({ unsure: true });
    await wrote("2", "unsure");
    await sql.query(
      `INSERT INTO "PayoutCall" (id,"payoutId",what,answer,at) VALUES ('look','shy','find','none',now())`,
    );
    await wrote("3", "asking");
    expect(await send()).toEqual({ sent: "fake:payout:shy" });
  }));
