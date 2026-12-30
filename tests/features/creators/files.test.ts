import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  clipFileKey,
  fileAddress,
  isGoodAddress,
  isSample,
  type SignedPost,
} from "../../../src/features/creators/creators.ts";
import { isSampleSize } from "../../../src/features/creators/samples.ts";
import { TestClock } from "../../support/test-clock.ts";

const post = "c" + "0".repeat(22) + "1",
  root = { auth: { production: true, baseURL: "https://ruken.io", secret: "a secret of these tests" } };
/** As `canSee()` answers for a clip that others see. */
const seen = { post, round: 2, files: "signed" } as unknown as SignedPost;
const made = "2027-06-01T12:00:00Z",
  rosa = "rosas-session.signature";
const addressFor = (cookie: string | null, file = "240.mp4") =>
  new URL(fileAddress(root, seen, file, cookie, new TestClock(made)), "https://ruken.io");
const good = (address: URL, cookie: string | null = rosa, at = made, from = root) =>
  isGoodAddress(from, address, cookie, new TestClock(at));

describe("the address of a clip's file", () => {
  it("is good for five minutes and not a moment longer", () => {
    const address = addressFor(rosa);
    expect(address.pathname).toBe(`/media/fan/${post}/2/240.mp4`);
    for (const [at, is] of [
      ["12:00:00", true],
      ["12:04:59.999", true],
      ["12:05:00", false],
      ["12:05:01", false],
      ["18:00:00", false],
    ] as const)
      expect(good(address, rosa, `2027-06-01T${at}Z`), at).toBe(is);
  });

  it("is good for one reader: nobody else's session opens it, and neither does none", () => {
    for (const cookie of [null, "", "tims-session.signature", rosa + "x"])
      expect(good(addressFor(rosa), cookie), String(cookie)).toBeFalse();
    expect(good(addressFor(null), null)).toBeTrue();
    expect(good(addressFor(null), rosa)).toBeFalse();
  });

  it("is one for all files of that clip, and for no other clip", () => {
    const address = addressFor(rosa),
      other = (from: string, to: string) => new URL(address.href.replace(from, to));
    for (const file of ["1080.mp4", "poster.jpg"]) {
      expect(addressFor(rosa, file).search).toBe(address.search);
      expect(good(other("240.mp4", file))).toBeTrue();
    }
    expect(good(other("/2/", "/1/"))).toBeFalse();
    expect(good(other("/2/", "/02/"))).toBeFalse();
    expect(good(other(post, post.replace("1", "2")))).toBeFalse();
  });

  it("is no good with any letter of it changed, left out or added", () => {
    const { href } = addressFor(rosa),
      from = href.indexOf(post),
      file = href.indexOf("240.mp4");
    for (let at = from; at < href.length; at += 1) {
      const letter = href[at]!;
      if ((at >= file && at < file + "240.mp4".length) || "/?=&".includes(letter)) continue;
      const others = [
        href.slice(0, at) + (letter === "a" ? "b" : "a") + href.slice(at + 1),
        href.slice(0, at) + (letter === "1" ? "2" : "1") + href.slice(at + 1),
        href.slice(0, at) + href.slice(at + 1),
      ];
      for (const changed of others) expect(good(new URL(changed)), changed).toBeFalse();
    }
    for (const changed of [
      href + "0",
      href.replace("until=", "until=0"),
      href.replace(/until=\d+/, "until=9999999999999"),
      href.replace(/key=.*/, "key="),
      href.replace(/[?].*/, ""),
    ])
      expect(good(new URL(changed)), changed).toBeFalse();
  });

  it("takes a secret, and that of another place is no good", () => {
    const from = (secret: string) => ({ auth: { ...root.auth, secret } });
    expect(good(addressFor(rosa), rosa, made, from("another secret"))).toBeFalse();
    for (const none of ["", "  "]) {
      expect(good(addressFor(rosa), rosa, made, from(none))).toBeFalse();
      expect(() => fileAddress(from(none), seen, "240.mp4", rosa, new TestClock(made))).toThrow("BETTER_AUTH_SECRET");
    }
  });

  it("leads to the sizes and the poster, and to nothing else that is kept of a clip", () => {
    for (const file of ["240.mp4", "360.mp4", "480.mp4", "720.mp4", "1080.mp4", "poster.jpg"])
      expect(clipFileKey(post, "2", file)).toBe(`fan/${post}/2/mp4/original/${file}`);
    for (const file of [
      "original.mp4",
      "original.mov",
      "facts.json",
      "failed",
      "look",
      "001.jpg",
      "look/001.jpg",
      "sound.m4a",
      "../original.mp4",
      "120.mp4",
      "240.mp4/",
      "240.MP4",
      "240.mp4\n",
      "",
    ])
      expect(clipFileKey(post, "2", file), file).toBeNull();
    for (const round of ["0", "02", "-1", "1.0", "1e0", " 1", "", "../1"])
      expect(clipFileKey(post, round, "240.mp4"), round).toBeNull();
    for (const id of ["", post.slice(1), post + "x", "../" + post, "1".repeat(24), post.toUpperCase()])
      expect(clipFileKey(id, "1", "240.mp4"), id).toBeNull();
  });
});

it("knows the three samples as they are, and none says where or when it was filmed", () => {
  for (const path of ["tests/support/maker-clip.mp4", "src/stories/clips/tall.mp4", "src/stories/clips/wide.mp4"]) {
    const file = readFileSync(path),
      sha256 = createHash("sha256").update(file).digest("hex");
    expect([isSampleSize(file.length), isSample({ bytes: file.length, sha256 })], path).toEqual([true, true]);
    expect(
      isSample({ bytes: file.length, sha256: sha256.replace(/.$/, last => (last === "0" ? "1" : "0")) }),
    ).toBeFalse();
    // An MP4 keeps when it was made, and when it was changed, in these: once for the whole and twice for each of its two tracks.
    const times: number[] = [];
    for (const box of ["mvhd", "tkhd", "mdhd"])
      for (let at = file.indexOf(box); at !== -1; at = file.indexOf(box, at + 4))
        times.push(file.readUInt32BE(at + 8), file.readUInt32BE(at + 12));
    expect(times, path).toEqual(Array.from({ length: 10 }, () => 0));
    for (const place of ["\u00a9xyz", "\u00a9day", "loci", "com.apple", "uuid", "Exif", "adobe"])
      expect(file.indexOf(place, 0, "latin1"), `${path} ${place}`).toBe(-1);
  }
  const small = readFileSync("src/stories/clips/small.mp4");
  expect(isSample({ bytes: small.length, sha256: createHash("sha256").update(small).digest("hex") })).toBeFalse();
});
