import type { Drive } from "./drive.ts";

let made = 0;
/** A link that waits, on a page of its owner's. A link has no file, so there is nothing to put away. */
const held = (action: string, order: object, reason?: string): Drive => ({
  press: "POST /api/staff/held/[id=id]", action, own: ["writer"], room: "held", limit: "api:staff:held:", status: 204, make: async (db, { writer }) => {
    const n = ++made, id = "heldlink" + String(n).padStart(16, "0");
    const ownerId = writer ?? (await db.user.create({ data: { name: "Pebble", email: id + "@example.test" } })).id;
    const { id: pageId } = await db.makerPage.upsert({ where: { userId: ownerId }, update: {}, create: { userId: ownerId, handle: "held" + n, name: "Pebble" } });
    const { id: key } = await db.pageLink.create({ data: { pageId, kind: "link", title: "Shop", url: "https://shop.example/" + n, position: n } });
    await db.mediaCheck.create({ data: { id, ownerId, kind: "link", key, state: "held", at: new Date() } });
    return { params: { id }, body: order, subject: { kind: "link", id }, ...reason && { detail: { reason } } };
  },
});

/** Unit H's presses. */
export const drives: Drive[] = [held("held.show", { do: "show" }), held("held.keep_out", { do: "keep-out", reason: "scam" }, "scam")];
