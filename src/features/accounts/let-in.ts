import type { AppRoot } from "../../lib/server/root.ts";
import { systemClock } from "../../lib/clock.ts";
import { signsInWith } from "./email.ts";
import { said, sendFailureCode, sendNotice } from "./notices.ts";
import { database, repository } from "./repository.ts";
import { messagesIn } from "./text-words.ts";

/** Tells someone from the wait list that they are in, by email when they have one and else by text. Answers whether it went. */
export async function tellLetIn(
  root: Pick<AppRoot, "auth" | "texter" | "mailer">,
  userId: string,
  db = database(),
): Promise<boolean> {
  const user = await repository(db, systemClock).credentials(userId),
    names = user && signsInWith(user),
    to = names?.email ?? names?.phoneNumber;
  if (!user || !to) return false;
  try {
    const w = await messagesIn(user.language);
    return await sendNotice(root, to, said(w.letIn, root.auth.baseURL, w.locale));
  } catch (error) {
    console.warn("Let in notice failed", sendFailureCode(error));
    return false;
  }
}
