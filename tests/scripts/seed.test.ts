import { match } from "../../src/params/id.ts";
import { outsideRepo, previewFile, sampleRepo } from "../../src/features/gamefiles/fake-github.ts";
// The preview seed's guard and its plan, without a database (spec slice 1, criterion 7, seed side). The seed writes to
// the Neon `preview` branch only: it refuses any address that is not this machine's own unless it runs in the preview
// workflow's own job, and it refuses before it connects. The rows and clips are checked against Postgres in
// seed.pg.ts (the postgres job).
import { describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { isSample } from "../../src/features/creators/samples.ts";
import {
  CHANNELS,
  CREATORS,
  CREATOR_MONTH,
  FAN_CLIPS,
  POOL_ASKS,
  seedCreatorMoney,
} from "../../scripts/seed-creators.ts";
import { monthOf, toMonth } from "../../src/features/money/calendar.ts";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import {
  checkTarget,
  listPreviewKeys,
  shouldUpload,
  lastWeek,
  CLIPS,
  HELD_CLIP,
  TASTES,
  REVIEWS,
  TALKS,
  REPLIES,
  HELP_THREADS,
  HELP_MESSAGES,
  MOD_ADDRESSED,
  CASE_PEOPLE,
  WEEK_PERSON,
  GAMES,
  STUDIO_GAMES,
  STORE_GAMES,
  STORE_PEOPLE,
  MONEY_GAMES,
  MONEY_PEOPLE,
  MAKERS,
  MEMBERS,
  STAFF,
  PHOTO,
  putSamples,
  RealAccountsFound,
  seed,
  TEST_EMAIL_DOMAIN,
  uploadSamples,
} from "../../scripts/seed-preview.ts";
import { MONEY_EXTRAS } from "../../scripts/seed-money.ts";
import { ACHIEVEMENT_DRAFT, EXTRA_DRAFTS, EXTRAS, RACE_AWARDS, RACE_EXTRA, RETIRED } from "../../scripts/seed-store.ts";

const ROOT = join(import.meta.dir, "../..");
const NEON = "postgresql://someone:secret@ep-quiet-sea-123456.eu-central-1.aws.neon.tech/neondb?sslmode=require";
const PREVIEW_JOB = { GITHUB_ACTIONS: "true", GITHUB_WORKFLOW: "Preview", GITHUB_JOB: "preview" };

describe("where the seed may write", () => {
  it("refuses with no address", () => {
    expect(checkTarget({})).toEqual({ ok: false, why: expect.stringContaining("No database address") });
  });

  it("refuses a remote database outside the preview workflow", () => {
    const result = checkTarget({ DIRECT_DATABASE_URL: NEON });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.why).toContain("preview workflow");
  });

  it("refuses a remote database from any other workflow or job, the deploy's included", () => {
    for (const env of [
      { ...PREVIEW_JOB, GITHUB_WORKFLOW: "Deploy" },
      { ...PREVIEW_JOB, GITHUB_WORKFLOW: "CI" },
      { ...PREVIEW_JOB, GITHUB_JOB: "deploy" },
      { ...PREVIEW_JOB, GITHUB_ACTIONS: "false" },
    ]) {
      expect(checkTarget({ ...env, DIRECT_DATABASE_URL: NEON }).ok).toBe(false);
    }
  });

  it("refuses when the two addresses disagree, so it never seeds one database while Prisma migrated another", () => {
    const other = NEON.replace("ep-quiet-sea", "ep-loud-sky");
    expect(checkTarget({ ...PREVIEW_JOB, DIRECT_DATABASE_URL: NEON, DATABASE_URL: other }).ok).toBe(false);
  });

  it("refuses an address it cannot read", () => {
    expect(checkTarget({ DIRECT_DATABASE_URL: "not an address" }).ok).toBe(false);
  });

  it("writes to the preview branch from the preview workflow's own job", () => {
    expect(checkTarget({ ...PREVIEW_JOB, DIRECT_DATABASE_URL: NEON, DATABASE_URL: NEON })).toEqual({
      ok: true,
      url: NEON,
      local: false,
    });
  });

  it("writes to this machine's own Postgres (CI's postgres service, a builder's container)", () => {
    for (const host of ["localhost", "127.0.0.1", "[::1]"]) {
      const url = `postgresql://postgres:postgres@${host}:5432/postgres`;
      expect(checkTarget({ DATABASE_URL: url })).toEqual({ ok: true, url, local: true });
    }
  });

  it("the command refuses before it connects, and says why", () => {
    const run = spawnSync(process.execPath, ["run", join(ROOT, "scripts/seed-preview.ts")], {
      env: { PATH: process.env.PATH, DIRECT_DATABASE_URL: NEON },
      encoding: "utf8",
    });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("Refused");
    expect(run.stderr).not.toContain("secret");
    expect(run.stdout).not.toContain("Seeded");
  });

  // The preview runs it with Node and no build, which can't load Svelte, or a file that needs more than its types taken out.
  it("plain Node loads it, with the money's own code", () => {
    const run = spawnSync("node", [join(ROOT, "scripts/seed-preview.ts")], {
      env: { PATH: process.env.PATH, DIRECT_DATABASE_URL: NEON },
      encoding: "utf8",
    });
    expect(run.stderr).toContain("Refused");
    expect(run.status).toBe(1);
  }, 30_000);
});

describe("what the seed puts in", () => {
  it("keeps creator earnings historical and refuses to post the hold while it is still November in Chicago", async () => {
    expect(CREATOR_MONTH).toBe(toMonth("2026-08"));
    expect(FAN_CLIPS.every(clip => monthOf(clip.createdAt.getTime()) === CREATOR_MONTH)).toBe(true);
    await expect(seedCreatorMoney({} as never, [], Date.parse("2026-12-01T05:59:59Z"))).rejects.toThrow(
      "November 2026",
    );
  });

  it.each([
    // Every day of one week, at noon in Chicago, looks back at the same one.
    ...[21, 22, 23, 24, 25, 26, 27].map(day => [`2026-12-${day}T18:00:00Z`, "2026-12-14", "2026-12-16T18:00:00Z"]),
    // The week turns at midnight in Chicago, not in UTC.
    ["2026-12-21T05:59:59Z", "2026-12-07", "2026-12-09T18:00:00Z"],
    ["2026-12-21T06:00:00Z", "2026-12-14", "2026-12-16T18:00:00Z"],
    // Summer time ends on Sunday 1 November 2026.
    ["2026-11-02T05:59:59Z", "2026-10-19", "2026-10-21T17:00:00Z"],
    ["2026-11-02T06:00:00Z", "2026-10-26", "2026-10-28T17:00:00Z"],
    ["2026-11-09T06:00:00Z", "2026-11-02", "2026-11-04T18:00:00Z"],
    // It starts on Sunday 14 March 2027.
    ["2027-03-15T04:59:59Z", "2027-03-01", "2027-03-03T18:00:00Z"],
    ["2027-03-15T05:00:00Z", "2027-03-08", "2027-03-10T18:00:00Z"],
    ["2027-03-22T05:00:00Z", "2027-03-15", "2027-03-17T17:00:00Z"],
    // Over a new year.
    ["2027-01-01T18:00:00Z", "2026-12-21", "2026-12-23T18:00:00Z"],
  ] as [string, string, string][])(
    "puts the AI calls of a seed at %s in the last full Chicago week",
    (now, week, calledAt) => {
      expect(lastWeek(Date.parse(now))).toEqual({ week: new Date(week), calledAt: new Date(calledAt) });
    },
  );

  it("gives every route-addressed fixture a fixed id the router accepts", () => {
    const rows = [
      ...TASTES,
      ...REVIEWS,
      ...TALKS,
      ...REPLIES,
      ...HELP_THREADS,
      ...HELP_MESSAGES,
      ...MOD_ADDRESSED,
      ...CASE_PEOPLE,
      WEEK_PERSON,
      ...STORE_PEOPLE,
      ...EXTRAS,
      ...EXTRA_DRAFTS,
      RETIRED,
      ACHIEVEMENT_DRAFT,
      RACE_EXTRA,
      ...RACE_AWARDS,
      ...MONEY_PEOPLE,
      ...MONEY_EXTRAS,
      ...CREATORS,
      ...FAN_CLIPS,
      ...CHANNELS,
      ...CHANNELS.map(({ postId }) => ({ id: postId })),
      ...Object.values(POOL_ASKS).map(id => ({ id })),
    ];
    expect(new Set(rows.map(row => row.id)).size).toBe(140);
    for (const { id } of rows) expect(match(id), id).toBe(true);
  });

  it("never updates or deletes rows through append-only Prisma delegates", () => {
    const source = ["seed-preview", "seed-store", "seed-money", "seed-creators"]
      .map(name => readFileSync(join(ROOT, `scripts/${name}.ts`), "utf8"))
      .join("\n");
    const delegates = [
      "fanClipSent",
      "lockedPostDeleted",
      "poolVersion",
      "playerCounted",
      "creatorStatement",
      "creatorLine",
      "creatorHold",
      "creatorHoldPlayer",
      "membershipPayment",
      "membershipStart",
      "gamePull",
      "playPass",
      "playSession",
      "playBeat",
      "gameReview",
      "makerAgreement",
      "wishlistMail",
      "journalEntry",
      "gameReviewPart",
      "textSent",
      "decisionDay",
      "decisionOutcome",
      "staffRecord",
      "aiCall",
      "staffNote",
      "staffLookOver",
      "moderationNotice",
      "bannedPhone",
      "extraPurchase",
      "listingCheck",
      "membershipCharge",
      "membershipRefund",
      "journalLine",
      "playDay",
      "playDayRun",
      "poolRun",
      "poolShare",
      "statement",
      "moneyIn",
      "moneyBack",
      "studioLine",
      "moneyDispute",
      "disputeFight",
      "monthCheck",
      "shareAsk",
      "sharePart",
      "splitVersion",
      "splitShare",
      "payRun",
      "payout",
      "payoutCall",
      "moneyHold",
      "moneyHoldPart",
      "moneyHoldCover",
      "moneyHoldAccount",
    ];
    const mutation = new RegExp(String.raw`\b(${delegates.join("|")})\s*\.\s*(update|delete)(Many)?\s*\(`, "g");
    expect(source.match(mutation) ?? []).toEqual([]);
  });

  it("at least 3 games, 2 makers and 5 members, each marked as test data", () => {
    expect(GAMES.length).toBeGreaterThanOrEqual(3);
    expect(MAKERS.length).toBeGreaterThanOrEqual(2);
    expect(MEMBERS).toHaveLength(5);
    for (const person of [...MAKERS, ...MEMBERS, STAFF]) {
      expect(person.handle).not.toBe("inbox");
      expect(person.email.endsWith(`@${TEST_EMAIL_DOMAIN}`)).toBe(true);
      expect(person.name.startsWith("Test ")).toBe(true);
      expect(person.id.startsWith("seed-")).toBe(true);
    }
    for (const game of [...GAMES, ...STUDIO_GAMES, ...STORE_GAMES, ...MONEY_GAMES]) {
      expect(game.name.startsWith("Test ")).toBe(true);
      expect(game.slug).not.toBe("inbox");
      expect(game.slug.startsWith("test-")).toBe(true);
      expect(game.publicId.startsWith("test")).toBe(true);
    }
  });

  it("one game with clips of both shapes", () => {
    const shapes = GAMES.map(game => new Set(CLIPS.filter(clip => clip.gameId === game.id).map(clip => clip.shape)));
    expect(shapes.some(one => one.has("upright") && one.has("wide"))).toBe(true);
  });

  it("clips are the test kit's own sample MP4s, at the bucket's address shape", () => {
    for (const clip of CLIPS) {
      expect(clip.file.startsWith("src/stories/clips/")).toBe(true);
      expect(existsSync(join(ROOT, clip.file))).toBe(true);
      const game = [...GAMES, ...STUDIO_GAMES].find(one => one.id === clip.gameId)!;
      expect(clip.key).toMatch(new RegExp(`^clips/${game.publicId}/${clip.shape}-[0-9a-f]{16}\\.mp4$`));
    }
  });

  it("stops listing preview keys at the last page even when it has a cursor", async () => {
    const keys = await listPreviewKeys("pictures/game/", async query => {
      expect(query.get("prefix")).toBe("pictures/game/");
      const cursor = query.get("cursor");
      if (cursor === null)
        return {
          result: [{ key: "pictures/game/a.jpg" }],
          result_info: { is_truncated: true, cursor: "next" },
        };
      expect(cursor).toBe("next");
      return {
        result: [{ key: "pictures/game/b.jpg" }],
        result_info: { is_truncated: false, cursor: "end" },
      };
    });
    expect(keys).toEqual(["pictures/game/a.jpg", "pictures/game/b.jpg"]);
  });

  it("uploads every clip, picture and game to the preview bucket, and only there", async () => {
    const sent: { bucket: string; key: string; file: string; bytes: number }[] = [];
    const types: Record<string, string> = {
      html: "text/html; charset=utf-8",
      jpg: "image/jpeg",
      png: "image/png",
      json: "application/json",
      mp4: "video/mp4",
      m4a: "audio/mp4",
    };
    await uploadSamples(async (bucket, key, file, contentType) => {
      expect(contentType).toBe(types[key.split(".").pop()!]!);
      if (key.startsWith("fan/") && key.endsWith(".mp4")) {
        const bytes = readFileSync(file);
        expect(isSample({ bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") }), key).toBe(
          true,
        );
      }
      sent.push({ bucket, key, file, bytes: statSync(file).size });
    });
    const expected = [...CLIPS, HELD_CLIP].map(clip => clip.key);
    for (const { id, state } of FAN_CLIPS) {
      if (state === "deleted") continue;
      const root = `fan/${id}/1/`,
        folder = root + "mp4/original/";
      expected.push(root + "original.mp4");
      if (["draft", "making", "failed"].includes(state)) continue;
      for (const name of ["240.mp4", "360.mp4", "poster.jpg", "facts.json"]) expected.push(folder + name);
      if (state === "waiting")
        expected.push(
          ...Array.from({ length: 16 }, (_, i) => folder + "look/" + String(i + 1).padStart(3, "0") + ".jpg"),
          folder + "look/sound.m4a",
        );
    }
    for (const clip of [...CLIPS, HELD_CLIP]) {
      if (clip.gameId === "seed-game-cloud") continue;
      const folder = clip.key.replace("/" + clip.shape, "/mp4/" + clip.shape).slice(0, -4);
      for (const name of ["240.mp4", "360.mp4", "poster.jpg", "facts.json"]) {
        expected.push(folder + "/" + name);
        const sample = clip.shape === "upright" ? "tall" : "wide";
        expect(sent.find(item => item.key === folder + "/" + name)?.file).toBe(
          join(ROOT, "src/stories/clips/ladder", sample, name),
        );
      }
    }
    for (const game of [...GAMES, ...STUDIO_GAMES, ...STORE_GAMES, ...MONEY_GAMES]) {
      const html = `files/${game.publicId}/${game.pullId}/index.html`;
      expected.push(html);
      expect(sent.find(item => item.key === html)?.bytes).toBe(
        previewFile(game.id === "seed-game-waiting" ? outsideRepo : sampleRepo).bytes.length,
      );
      for (let i = 0; i < 3; i++) {
        const key = `pictures/${game.publicId}/5eed00000000000${i}.jpg`;
        expected.push(key);
        expect(sent.find(item => item.key === key)?.file).toBe(join(ROOT, `tests/support/sample-game/${i}.jpg`));
      }
    }
    expected.push("pages/banners/5eed00000000face.png", "pictures/testorbit2/5eed00000000face.png");
    expect(PHOTO).toMatch(/^photos\/[0-9a-f]{16}\.jpg$/);
    expect(sent.map(one => one.key).sort()).toEqual([...expected, PHOTO].sort());
    expect(new Set(sent.map(one => one.bucket))).toEqual(new Set(["ruken-preview-games"]));
    for (const one of sent) expect(one.bytes).toBeGreaterThan(0);
  });
});

describe("when the clips cannot be put in the bucket", () => {
  it("says why, on one line, and does not stop the preview", async () => {
    const result = await putSamples(async () => {
      throw new Error("Command failed: wrangler r2 object put\n403: Forbidden");
    });
    expect(result).toEqual({ ok: false, why: "Command failed: wrangler r2 object put" });
  });

  it("says nothing went wrong when every clip went in", async () => {
    expect(await putSamples(async () => {})).toEqual({ ok: true });
  });
});

describe("a database that is not the preview's", () => {
  it("is refused when it holds any account not marked as test data, before a single write", async () => {
    const writes: string[] = [];
    const write = (what: string) => async () => {
      writes.push(what);
      return null;
    };
    const db = {
      user: { count: async () => 1, upsert: write("user") },
      makerPage: { upsert: write("makerPage"), update: write("makerPage") },
      game: { upsert: write("game"), update: write("game") },
      gamePull: { findUnique: async () => null, create: write("gamePull") },
      gameClip: { upsert: write("gameClip"), update: write("gameClip") },
    } as never;
    await expect(seed(db)).rejects.toBeInstanceOf(RealAccountsFound);
    expect(writes).toEqual([]);
  });

  it("counts every account outside the four synthetic domains", async () => {
    let asked: unknown;
    const db = {
      user: { count: async (args: unknown) => ((asked = args), 1), upsert: async () => null },
    } as never;
    await seed(db).catch(() => {});
    expect(asked).toEqual({
      where: {
        NOT: {
          OR: [
            { email: { endsWith: "@test.ruken.invalid" } },
            { email: { endsWith: "@preview.ruken.invalid" } },
            { email: { endsWith: "@example.com" } },
            { email: { endsWith: "@deleted.invalid" } },
            { email: { endsWith: "@studio.invalid" } },
          ],
        },
      },
    });
  });
});

describe("the preview workflows run the seed with what each half needs", () => {
  const stepOf = (file: string, name: string) => {
    const workflow = readFileSync(join(ROOT, ".github/workflows", file), "utf8"),
      at = workflow.indexOf("- name: " + name);
    return workflow.slice(at, workflow.indexOf("- name:", at + 1));
  };

  it("the rows go in with the preview database's address and no key, and the files with both", () => {
    const rows = stepOf("preview.yml", "Migrate and seed the preview database"),
      files = stepOf("preview-publish.yml", "Put the sample files in the preview bucket");
    for (const step of [rows, files])
      expect(step).toContain("DIRECT_DATABASE_URL: ${{ secrets.PREVIEW_DIRECT_DATABASE_URL }}");
    expect(rows).toContain("pnpm seed:preview");
    expect(rows).not.toContain("CLOUDFLARE");
    expect(files).toContain("CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_PREVIEW_TOKEN }}");
    expect(files).toContain("node scripts/seed-preview.ts --files");
  });

  it("the command the workflow calls is this script", () => {
    const scripts = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).scripts;
    expect(scripts["seed:preview"]).toBe("node scripts/seed-preview.ts");
  });
});

it("rejects alternative hosts and non-Postgres schemes", () => {
  for (const url of [
    "https://localhost/db",
    ...["host", "hostaddr", "HoSt", "%68ost"].map(key => "postgres://localhost/db?" + key + "=remote"),
  ])
    expect(checkTarget({ ...PREVIEW_JOB, DATABASE_URL: url }).ok).toBe(false);
});

it("never uploads local seed clips even with a token", () => {
  expect(shouldUpload(true, "present")).toBe(false);
  expect(shouldUpload(false, undefined)).toBe(false);
  expect(shouldUpload(false, "present")).toBe(true);
});

it("rejects a non-made-up phone even on a synthetic account, before writing", async () => {
  const db = { user: { count: async () => 0, findMany: async () => [{ phoneNumber: "+13125550200" }] } };
  await expect(seed(db as never)).rejects.toBeInstanceOf(RealAccountsFound);
});
