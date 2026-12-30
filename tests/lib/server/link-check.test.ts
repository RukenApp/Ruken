import { describe, expect, it } from "bun:test";
import { createFakeLinkChecker, createLocalLinkChecker, UNSAFE_TEST_HOST } from "../../../src/lib/server/link-check.ts";

const rules: [string, "no" | "unsure", string[]][] = [
  ["not_an_address", "no", ["", "example.org", "https://", "https://localhost/", "/feed"]],
  ["not_https", "no", ["http://example.org/", "javascript:alert(1)", "data:text/html,hi", "ftp://example.org/"]],
  ["login", "no", ["https://name@example.org/", "https://name:word@example.org/", "https://ruken.io@example.org/"]],
  // The parser writes every way of typing an IP the same way.
  [
    "ip_address",
    "no",
    [
      "https://192.0.2.7/",
      "https://3221225991/",
      "https://0xc0000207/",
      "https://192.0.2.7./",
      "https://[2001:db8::1]/",
    ],
  ],
  ["port", "no", ["https://example.org:8443/", "https://ruken.io:444/"]],
  ["punycode", "no", ["https://xn--e1awd7f.example/", "https://www.xn--e1awd7f.example/", "https://rukеn.io/"]],
  [
    "looks_like_ruken",
    "no",
    [
      "https://ruken.co/",
      "https://www.ruken.com/",
      "https://RUKEN.APP/",
      "https://ruken-io.example/",
      "https://rukenio.example/",
      "https://ruken.io.example/",
      "https://login-ruken.io/",
      "https://rukken.io/",
      "https://ruke.io/",
      "https://rukem.io/",
      "https://rukne.io/",
      "https://www.ruk3n.io/",
      "https://ruken.i0.example/",
      "https://ruken-login.io/",
      "https://rukenplay.io/",
      "https://trueruken.io/",
      "https://pay.ruken-login.io/",
      "https://ruken.co.uk/",
      "https://www.ruken.com.br/",
      "https://ruken.de/",
    ],
  ],
  [
    "short_link",
    "unsure",
    [
      "https://bit.ly/abc",
      "https://www.tinyurl.com/abc",
      "https://BIT.LY/abc",
      "https://bit.ly./abc",
      "https://bit.ly../abc",
      "https://go.rebrand.ly/abc",
    ],
  ],
];

const fine = [
  "https://example.org/",
  "https://example.org:443/",
  "https://ruken.io/@test-pixel",
  "https://www.ruken.io/",
  "https://pixel.itch.io/",
  "https://ruken.itch.io/",
  "https://ruken.github.io/",
  "https://ruken.vercel.app/",
  "https://ruken-games.com/",
  "https://store.steampowered.com/app/1",
  "https://youtube.com/@test-pixel",
  "https://youtu.be/abc",
  "https://discord.gg/abc",
  "https://token.io/",
  "https://broken.io/",
  "https://orbit.ly/",
  "https://notbit.ly/",
  "https://example.org/?next=http://192.0.2.7/",
  "https://example.org/bit.ly",
  "https://example.org/ruken.io",
  "https://1.example/",
];

describe.each([
  ["local", createLocalLinkChecker],
  ["fake", createFakeLinkChecker],
] as const)("%s", (name, create) => {
  it("says which adapter it is", () => expect(create().name).toBe(name));

  it.each(rules)("answers %s with %s", async (saw, verdict, urls) => {
    for (const url of urls)
      expect({ url, ...(await create().check({ url })) }).toEqual({
        url,
        verdict,
        sure: verdict === "no" ? 100 : 0,
        saw,
      });
  });

  it("lets every other address through", async () => {
    for (const url of fine)
      expect({ url, ...(await create().check({ url })) }).toEqual({ url, verdict: "fine", sure: 100, saw: "" });
  });
});

it("only the fake refuses the seeded host", async () => {
  const url = "https://" + UNSAFE_TEST_HOST + "/prize";
  expect(await createFakeLinkChecker().check({ url })).toMatchObject({ verdict: "no", saw: "unsafe_site" });
  expect(await createFakeLinkChecker().check({ url: "https://" + UNSAFE_TEST_HOST + "./" })).toMatchObject({
    verdict: "no",
  });
  expect(await createLocalLinkChecker().check({ url })).toMatchObject({ verdict: "fine" });
  expect(await createFakeLinkChecker().check({ url: "https://not-" + UNSAFE_TEST_HOST + "/" })).toMatchObject({
    verdict: "fine",
  });
});
