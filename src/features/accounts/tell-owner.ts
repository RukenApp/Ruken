import type { AppRoot } from "../../lib/server/root.ts";
import { signsInWith } from "./email.ts";
import { noticeMail, sendFailureCode } from "./notices.ts";
import { database } from "./repository.ts";

/**
 * Emails the Owner that something waits for them, with a button to where it is. It says that and no more, as a mailbox is not Ruken: never a
 * name, or anything somebody wrote. False when there is nobody to email or it didn't go, so whoever asks can try again.
 */
export async function tellOwner(
  { auth, mailer }: Pick<AppRoot, "auth" | "mailer">,
  { subject, line, path }: { subject: string; line: string; path: `/${string}` },
  db = database(),
): Promise<boolean> {
  const owner = await db.user.findFirst({
      where: { staffMember: { is: { job: "owner", endedAt: null } } },
      select: { phoneNumber: true, email: true, emailVerified: true },
    }),
    to = owner && signsInWith(owner).email;
  if (!to) return false;
  try {
    return await mailer.send(
      noticeMail(to, {
        subject,
        body: `${line} ${new URL(path, auth.baseURL).href}`,
        button: "Open it",
        language: "en",
      }),
    );
  } catch (error) {
    console.warn("Owner email failed", sendFailureCode(error));
    return false;
  }
}
