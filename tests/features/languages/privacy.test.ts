import { expect, it } from "bun:test";
import { PRIVACY_CHANGED } from "../../../src/features/pages/changed.ts";
import { OWNER_READ } from "../../../src/features/pages/legal/signed.ts";
import { privacyParts } from "../../../src/features/pages/long-read.ts";
import { pickLegalWords } from "../../../src/lib/words/legal/index.ts";
import { load } from "../../../src/routes/(public)/privacy/+page.server.ts";

/** As the owner approved it on 2026-12-31. A changed letter needs their new yes. */
const LINE =
  "When a maker adds a language to their game's page, or asks our AI for more of it later, we send the game's name and the page's words to Anthropic, whose AI writes a first translation. Anthropic doesn't train its AI on them. It deletes them within 30 days, unless it has to keep them longer for the law or because they break its rules.";

it("says on Privacy who gets a page's words, letter for letter, wherever a vendor is sent them and nowhere else", async () => {
  const says = (translates: boolean) =>
    privacyParts(pickLegalWords("en"), { translates }).flatMap(({ id, bullets = [] }) =>
      bullets.map(line => [id, line]),
    );
  expect(says(true).filter(([, line]) => !says(false).some(([, other]) => other === line))).toEqual([["share", LINE]]);
  expect(says(true)).toHaveLength(says(false).length + 1);
  const open = async (name: string) =>
    (
      (await load({ locals: { root: { auth: { production: true }, translator: { name } } } } as never)) as {
        translates: boolean;
      }
    ).translates;
  expect([await open("vendor"), await open("off"), await open("fake")]).toEqual([true, false, false]);
  // The owner's yes, and the page's date.
  expect(OWNER_READ! >= "2026-12-31T20:21:49Z").toBe(true);
  expect(PRIVACY_CHANGED.toISOString().slice(0, 10) >= "2026-12-31").toBe(true);
});
