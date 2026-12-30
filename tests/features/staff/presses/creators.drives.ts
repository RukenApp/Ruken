import { expect } from "bun:test";
import { MEMBERS } from "../../../../scripts/seed-preview.ts";
import type { Drive } from "./drive.ts";

const press = "PUT /api/staff/creators/posts/[post=id]";
const drive = (action: string, body: object, down = false): Drive => ({
  press,
  action,
  status: action === "streams.on" ? 200 : 204,
  // Open cases include the reporter. Only an Owner may decide their own post, covered in reports.pg.ts.
  own: down ? undefined : ["reporter"],
  make: async (db, whose) => {
    const at = new Date(),
      game = await db.game.findFirstOrThrow();
    const { id: userId } = await db.user.create({
      data: { name: "Player", email: crypto.randomUUID() + "@example.test" },
    });
    const channel = await db.creatorChannel.create({
      data: { userId, place: "twitch", name: "example", placeUserId: userId, linkedAt: at },
    });
    const { id } = await db.creatorPost.create({
      data: {
        kind: "stream",
        state: "live",
        creatorUserId: userId,
        gameId: game.id,
        createdAt: at,
        shownAt: at,
        stream: { create: { place: "twitch", channelId: channel.id, startedAt: at, seenAt: at } },
        reports: {
          create: {
            userId: whose.reporter ?? MEMBERS[0].id,
            madeAt: at,
            changedAt: at,
            reason: "copied",
            ...(down && { closedAs: "taken_down", closedAt: at }),
          },
        },
      },
    });
    if (down)
      await db.$transaction(async tx => {
        await tx.creatorPost.update({
          where: { id },
          data: { state: "taken_down", why: "copied", downById: "jobowner", downAt: at },
        });
        await tx.liveStream.update({ where: { postId: id }, data: { endedAt: at } });
        await tx.streamsStopped.create({ data: { postId: id, userId, at } });
      });
    return {
      params: { post: id },
      body,
      ...(action === "child_safety.lock" && { stale: { lock: true, round: 1 } }),
      subject: { kind: "stream", id },
      ...(action === "report.take_down" && { why: "copied" }),
      ...(action === "child_safety.lock" && { detail: { case: expect.any(String) } }),
    };
  },
});

export const drives = [
  drive("report.leave_up", { leaveUp: true }),
  drive("report.take_down", { takeDown: "copied" }),
  drive("report.put_back", { putBack: true }, true),
  drive("streams.on", { letOn: true }, true),
  drive("child_safety.lock", { lock: true, round: null }),
];
