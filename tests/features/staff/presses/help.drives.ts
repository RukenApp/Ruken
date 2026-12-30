import type { Drive } from "./drive.ts";

/** A chat that waits for a person, or is over, of somebody new. */
async function chatOf(db: Parameters<Drive["make"]>[0], done = false) {
  const at = new Date(),
    { id: userId } = await db.user.create({ data: { name: "Mia Fern", email: crypto.randomUUID() + "@example.test" } });
  const {
    id,
    messages: [message],
  } = await db.rukenChat.create({
    include: { messages: true },
    data: {
      userId,
      why: "asked",
      madeAt: at,
      lastAt: at,
      ...(done ? { state: "done", doneAt: at } : { state: "waiting", waitsAt: at }),
      messages: { create: { writer: "member", words: "Where is my game?", madeAt: at } },
    },
  });
  return { params: { chat: id }, subject: { kind: "account", id: userId }, seen: message!.id };
}
const row = { press: "PUT /api/staff/chats/[chat=id]", room: "help", limit: "api:staff:standing:" } as const;
const drive = (
  what: string,
  action: string,
  more: (db: Parameters<Drive["make"]>[0]) => Promise<object> = async () => ({}),
): Drive => ({
  ...row,
  action,
  make: async db => {
    const { seen, ...made } = await chatOf(db, what === "open"),
      body = { do: what, seen, ...(await more(db)) };
    return { ...made, body, stale: { ...body, seen: "an-older-message" } };
  },
});

export const drives: Drive[] = [
  drive("take", "chat.take"),
  drive("answer", "chat.answer", async () => ({ words: "It went live this morning." })),
  drive("close", "chat.close"),
  drive("open", "chat.open_again"),
  // Whoever has the Money job, and isn't the one who hands it over.
  { ...drive("hand", "chat.hand", async () => ({ to: "jobmoney" })), by: "lead" },
];
