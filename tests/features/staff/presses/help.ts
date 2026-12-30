import type { PressRow } from "./row.ts";

/** The Help room of Slice 11b: the chats that a person has to answer. */
export const presses: PressRow[] = [
  {
    press: "PUT /api/staff/chats/[chat=id]",
    lines: {
      "chat.take": "chats",
      "chat.answer": "chats",
      "chat.hand": "chats",
      "chat.close": "chats",
      "chat.open_again": "chats",
    },
  },
];
