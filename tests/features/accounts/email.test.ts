import { expect, it } from "bun:test";
import { inboxOf, maskedEmail, namesOf, signsInWith, typedEmail } from "../../../src/features/accounts/email.ts";
import { noticeMail, sendNotice } from "../../../src/features/accounts/notices.ts";
import { words as messages } from "../../../src/lib/words/messages/en.ts";

it("reads a typed address, and only a made-up one outside production", () => {
  expect(typedEmail(" Robin@Mail.Example ", true)).toBe("robin@mail.example");
  expect(typedEmail("robin@mail.example", false)).toBeNull();
  expect(typedEmail("robin@example.com", false)).toBe("robin@example.com");
  for (const bad of [
    "",
    "robin",
    "@example.com",
    "a b@example.com",
    "x@preview.ruken.invalid",
    "a".repeat(250) + "@example.com",
  ])
    expect(typedEmail(bad, true), bad).toBeNull();
});

it("finds the inbox behind a spelling", () => {
  expect(["r.o.bin+ruken@gmail.com", "robin@googlemail.com"].map(inboxOf)).toEqual([
    "robin@gmail.com",
    "robin@gmail.com",
  ]);
  expect(inboxOf("r.obin+x@example.com")).toBe("r.obin@example.com");
  expect(inboxOf("+x@example.com")).toBe("+x@example.com");
});

it("hides most of an address, and all of a stand-in", () => {
  expect(["robin@example.com", "ab@example.com", "a@example.com"].map(maskedEmail)).toEqual([
    "ro•••@example.com",
    "a•••@example.com",
    "a•••@example.com",
  ]);
  expect(
    namesOf(signsInWith({ phoneNumber: "+13125550149", email: "x@preview.ruken.invalid", emailVerified: false })),
  ).toEqual(["+13125550149"]);
  expect(namesOf(signsInWith({ phoneNumber: null, email: "a@example.com", emailVerified: true }))).toEqual([
    "a@example.com",
  ]);
});

it("mails a notice in the text's words, and texts it to a number", async () => {
  const said = { subject: "Your Ruken password changed", body: messages.passwordChanged.body("https://ruken.example") };
  expect(noticeMail("a@example.com", said)).toMatchObject({
    to: "a@example.com",
    subject: said.subject,
    text: "Your password was changed and we signed you out everywhere. Not you? Choose a new one: https://ruken.example/forgot-password",
  });
  const went: unknown[] = [];
  const by = {
    mailer: {
      send: async (mail: object) => {
        went.push(mail);
        return true;
      },
    },
    texter: {
      send: async (text: object) => {
        went.push(text);
        return { sent: true, providerId: "x" } as const;
      },
    },
  };
  expect([await sendNotice(by, "a@example.com", said), await sendNotice(by, "+13125550149", said)]).toEqual([
    true,
    true,
  ]);
  expect(went).toEqual([noticeMail("a@example.com", said), { to: "+13125550149", line: "account", body: said.body }]);
});
