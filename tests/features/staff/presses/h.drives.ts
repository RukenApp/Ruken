import { expect } from "bun:test";
import { kinds, post } from "./d.drives.ts";
import { files, type Drive, type Made, type Whose } from "./drive.ts";

let made = 0;
/** A link that waits, on a page of its owner's. A link has no file, so there is nothing to put away. */
const held = (action: string, order: object, reason?: string): Drive => ({
  press: "POST /api/staff/held/[id=id]",
  action,
  own: ["writer"],
  room: "held",
  limit: "api:staff:held:",
  status: 204,
  make: async (db, { writer }) => {
    const n = ++made,
      id = "heldlink" + String(n).padStart(16, "0");
    const ownerId = writer ?? (await db.user.create({ data: { name: "Pebble", email: id + "@example.test" } })).id;
    const { id: pageId } = await db.makerPage.upsert({
      where: { userId: ownerId },
      update: {},
      create: { userId: ownerId, handle: "held" + n, name: "Pebble" },
    });
    const { id: key } = await db.pageLink.create({
      data: { pageId, kind: "link", title: "Shop", url: "https://shop.example/" + n, position: n },
    });
    await db.mediaCheck.create({ data: { id, ownerId, kind: "link", key, state: "held", at: new Date() } });
    return { params: { id }, body: order, subject: { kind: "link", id }, ...(reason && { detail: { reason } }) };
  },
});

/** A picture that could harm a child, waiting or up. It is three plain bytes. */
async function picture(db: Parameters<Drive["make"]>[0], state: "held" | "shown", owner?: string) {
  const n = String(++made).padStart(16, "0"),
    id = "picture0" + n,
    key = `photos/${n}.jpg`;
  const ownerId = owner ?? (await db.user.create({ data: { name: "Pebble", email: id + "@example.test" } })).id;
  const photoKey = state === "shown" ? key : null;
  await db.makerPage.upsert({
    where: { userId: ownerId },
    update: { photoKey },
    create: { userId: ownerId, handle: "held" + made, name: "Pebble", photoKey },
  });
  await db.mediaCheck.create({ data: { id, ownerId, kind: "photo", key, state, at: new Date() } });
  await files.put(key, new Uint8Array([255, 216, 255]));
  return { id, key, ownerId, subject: { kind: "photo", id } };
}
const itsCase = { case: expect.any(String) as string };
const locks: Drive[] = [
  {
    press: "POST /api/staff/held/[id=id]",
    action: "child_safety.lock",
    own: ["writer"],
    room: "held",
    limit: "api:staff:held:",
    status: 204,
    make: async (db, { writer }) => {
      const { id, subject } = await picture(db, "held", writer);
      return { params: { id }, body: { do: "lock" }, subject, detail: itsCase };
    },
  },
  {
    press: "POST /api/staff/child-safety",
    action: "child_safety.lock",
    room: "find",
    limit: "api:staff:child-safety:",
    status: 204,
    make: async db => {
      const { key, ownerId, subject } = await picture(db, "shown"),
        body = { account: ownerId, kind: "photo", key, room: "find" };
      // The one that was seen has been replaced since.
      const old = key.replace("photos/0", "photos/f");
      await files.put(old, new Uint8Array([255, 216, 255]));
      return { params: {}, body, stale: { ...body, key: old }, subject, detail: itsCase };
    },
  },
  // From a report on their page, which names the page and never the account.
  {
    press: "POST /api/staff/child-safety",
    action: "child_safety.lock",
    room: "reports",
    limit: "api:staff:child-safety:",
    status: 204,
    make: async db => {
      const { key, ownerId, subject } = await picture(db, "shown"),
        { handle: page } = await db.makerPage.findUniqueOrThrow({ where: { userId: ownerId } });
      return { params: {}, body: { room: "reports", page, kind: "photo", key }, subject, detail: itsCase };
    },
  },
];
/** The same for a post, as it was read in Held or on a report. */
const onWords = (kind: (typeof kinds)[number], room: "held" | "reports"): Drive => ({
  press: "POST /api/staff/child-safety",
  action: "child_safety.lock",
  same: true,
  ...(room === "held" && { own: ["writer", "reporter", "maker"] }),
  room,
  limit: "api:staff:child-safety:",
  status: 204,
  make: async (db, whose) => {
    const { id, changedAt } = await post(db, kind, whose),
      body = { room, kind, id, version: changedAt.toISOString() };
    return {
      params: {},
      body,
      stale: { ...body, version: new Date(+changedAt - 1).toISOString() },
      subject: { kind, id },
      detail: itsCase,
    };
  },
});
/** The same for a clip or a picture of a game, in To check or on a report. */
const inGame = (kind: "clip" | "game_picture", room: "games" | "reports"): Drive => ({
  press: "POST /api/staff/child-safety",
  action: "child_safety.lock",
  own: ["writer"],
  room,
  limit: "api:staff:child-safety:",
  status: 204,
  make: async (db, { writer }) => {
    const n = ++made,
      publicId = "lockgame" + String.fromCharCode(97 + Math.floor(n / 26), 97 + (n % 26)),
      name = "ab" + String(n).padStart(14, "0");
    const makerUserId =
      writer ?? (await db.user.create({ data: { name: "Fern", email: publicId + "@example.test" } })).id;
    const { id: gameId } = await db.game.create({ data: { name: "Waves", publicId, slug: publicId, makerUserId } });
    const file = kind === "clip" ? `clips/${publicId}/wide-${name}.mp4` : `pictures/${publicId}/${name}.jpg`,
      row = { gameId, key: file, bytes: 3 };
    await files.put(file, new Uint8Array([255, 216, 255]));
    if (kind === "clip") await db.gameHeldClip.create({ data: { ...row, shape: "wide", contentType: "video/mp4" } });
    else await db.gamePicture.create({ data: { ...row, position: 0, contentType: "image/jpeg", alt: "Waves" } });
    const body = { room, file };
    return {
      params: {},
      body,
      stale: { ...body, file: file.replace(name, "f".repeat(16)) },
      subject: { kind, id: `${publicId}x${name}` },
      detail: itsCase,
    };
  },
});
/**
 * The Owner's answer to a case that is open. Its move isn't marked as finished: a wrong call marks that first, in a commit of its
 * own, which would stay when the line can't be kept. `looked` is one whose picture the Owner has opened, as a wrong call needs.
 */
const answer = (
  action: string,
  body: object,
  rest: Partial<Drive> = {},
  says: Partial<Made> = {},
  looked = false,
): Drive => ({
  press: "POST /api/staff/child-safety/[id=id]",
  action,
  room: "child_safety",
  limit: "api:staff:child-safety:",
  ...rest,
  make: async db => {
    const { id: subjectId, key, ownerId: uploaderId } = await picture(db, "held"),
      lockedKey = `locked/${subjectId}.jpg`,
      at = new Date();
    await db.mediaCheck.delete({ where: { id: subjectId } });
    await files.put(lockedKey, new Uint8Array([255, 216, 255]));
    const { id } = await db.childSafetyCase.create({
      data: {
        kind: "photo",
        subjectId,
        key,
        lockedKey,
        wasUp: false,
        uploaderId,
        facts: {},
        lockedAt: at,
        lockedById: "jobchecker",
      },
    });
    if (looked)
      await db.staffRecord.create({
        data: {
          at,
          actor: "person",
          actorId: "jobowner",
          job: "owner",
          action: "child_safety.show",
          room: "child_safety",
          subjectKind: "child_safety",
          subjectId: id,
        },
      });
    return { params: { id }, body, subject: { kind: "child_safety", id }, ...says };
  },
});

/** Someone who posted more in a day than our AI looks at in full. */
const flood: Drive = {
  press: "POST /api/staff/held/[id=id]",
  action: "held.seen",
  own: ["writer"],
  room: "held",
  limit: "api:staff:held:",
  status: 204,
  make: async (db, { writer }) => {
    const id = "floodcard" + String(++made).padStart(15, "0"),
      personId = writer ?? (await db.user.create({ data: { name: "Pebble", email: id + "@example.test" } })).id;
    await db.aiFlag.create({
      data: { id, kind: "person", thingId: personId, personId, reason: "flood", wouldHide: false, at: new Date() },
    });
    return { params: { id }, body: { do: "seen" }, subject: { kind: "account", id: personId } };
  },
};

/** A name our AI asks about, up or hidden until a person looks. */
async function named(db: Parameters<Drive["make"]>[0], { writer }: Whose, hidden = false) {
  const n = ++made,
    at = new Date(),
    name = hidden ? "Player 4821" : "Free Coins",
    look = { state: "done", dueAt: at, at, doneAt: at };
  const userId = writer ?? (await db.user.create({ data: { name, email: `named${n}@example.test` } })).id,
    about = { kind: "name", thingId: userId, personId: userId };
  await db.makerPage.upsert({ where: { userId }, update: { name }, create: { userId, handle: "named" + n, name } });
  await db.aiFlag.deleteMany({ where: about });
  await db.aiLook.upsert({
    where: { kind_thingId: { kind: "name", thingId: userId } },
    update: look,
    create: { ...about, ...look },
  });
  const { id } = await db.aiFlag.create({
    data: { ...about, reason: "scam", wouldHide: hidden, hid: hidden, kept: hidden ? "Free Coins" : null, at },
  });
  return { id, at, subject: { kind: "name", id: userId } };
}
const onName = (action: string, body: object, hidden: boolean, detail?: object): Drive => ({
  press: "POST /api/staff/held/[id=id]",
  action,
  own: ["writer"],
  room: "held",
  limit: "api:staff:held:",
  status: 204,
  make: async (db, whose) => {
    const { id, subject } = await named(db, whose, hidden);
    return { params: { id }, body, subject, detail };
  },
});
const names: Drive[] = [
  onName("report.post.leave_up", { do: "leave-up" }, false),
  onName("report.post.take_down", { do: "take-down", reason: "scam" }, false, { reason: "scam" }),
  onName("held.put_back", { do: "put-back" }, true),
  onName("held.keep_hidden", { do: "keep-hidden" }, true, { reason: "scam" }),
  {
    press: "POST /api/staff/child-safety",
    action: "child_safety.lock",
    own: ["writer"],
    room: "held",
    limit: "api:staff:child-safety:",
    status: 204,
    make: async (db, whose) => {
      const { at, subject } = await named(db, whose),
        body = { room: "held", ...subject, version: at.toISOString() };
      return {
        params: {},
        body,
        stale: { ...body, version: new Date(+at - 1).toISOString() },
        subject,
        detail: itsCase,
      };
    },
  },
];

/** Someone who may want to hurt themselves. What a call to 911 needs can be read again, and leaves the card as it is. */
const onCare = (
  action: string,
  order: string,
  on: "writer" | "post",
  rest: Partial<Drive>,
  says: Partial<Made> = {},
): Drive => ({
  press: "POST /api/staff/held/[id=id]",
  action,
  room: "held",
  limit: "api:staff:held:",
  status: 204,
  ...rest,
  make: async (db, { writer }) => {
    const n = String(++made).padStart(16, "0"),
      id = "carecard" + n,
      review = "carepost" + n;
    const personId = writer ?? (await db.user.create({ data: { name: "Pebble", email: id + "@example.test" } })).id;
    await db.aiFlag.create({
      data: {
        id,
        kind: "care",
        thingId: "review/" + review,
        personId,
        reason: "self_harm",
        wouldHide: false,
        at: new Date(),
      },
    });
    return {
      params: { id },
      body: { do: order },
      subject: on === "writer" ? { kind: "account", id: personId } : { kind: "review", id: review },
      ...says,
    };
  },
});
const care = [
  onCare("held.care_write", "care-write", "writer", { own: ["writer"] }),
  onCare("held.care_leave", "care-leave", "post", { own: ["writer"] }),
  onCare(
    "account.details",
    "care-details",
    "writer",
    { room: "find", limit: "api:staff:details:", status: 200, alone: true, again: true },
    { why: "Someone may be in danger", detail: { why: "danger" } },
  ),
];

/** Unit H's presses. */
export const drives: Drive[] = [
  ...locks,
  inGame("clip", "games"),
  inGame("game_picture", "reports"),
  ...names,
  ...care,
  ...kinds.flatMap(kind => [onWords(kind, "held"), onWords(kind, "reports")]),
  flood,
  answer("child_safety.show", { do: "show" }, { again: true, alone: true }),
  answer("child_safety.report", { do: "report", number: "12345" }, { status: 204 }),
  answer("child_safety.not_harm", { do: "not-harm", gone: false }, {}, { detail: { back: true } }, true),
  held("held.show", { do: "show" }),
  held("held.keep_out", { do: "keep-out", reason: "scam" }, "scam"),
];
