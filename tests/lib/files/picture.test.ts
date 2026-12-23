import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { cleanPicture } from "../../../src/lib/files/picture.ts";
import { cameraNotes, chunk, JFIF, join, jpegFile, PLACE, PNG_START, pngFile, riff, segment, vp8x, webpFile } from "../../support/picture-files.ts";

/** Exif data with a turn in it and nothing else, written out by hand. */
const turned = (turn: number) => Buffer.from(`4d4d002a00000008000101120003000000010${String(turn).padStart(3, "0")}000000000000`, "hex");
const has = (bytes: Uint8Array | null, text: string) => Buffer.from(bytes!).includes(text, 0, "latin1");
const icc = segment(0xe2, "ICC_PROFILE\0\x01\x01made-up colours");
const adobe = segment(0xee, "Adobe\0\x64\0\0\0\0\x01");
const pixels = riff("VP8 ", [0, 0, 0, 0x9d, 1, 0x2a, 0x80, 2, 0x80, 2, 7]);
const frame = (...parts: Uint8Array[]) => riff("ANMF", join(new Array<number>(16).fill(5), ...parts));

describe("a clean picture", () => {
  it.each([
    ["JPEG", jpegFile({ before: [JFIF, adobe, icc] })],
    ["PNG", pngFile()],
    ["WebP", webpFile(pixels)],
    ["WebP with see-through parts", webpFile(vp8x(0x30), riff("ICCP", "colours"), riff("ALPH", [1, 2, 3]), pixels)],
    ["moving WebP", webpFile(vp8x(0x12), riff("ANIM", [0, 0, 0, 0, 0, 0]), frame(riff("ALPH", [1]), pixels), frame(riff("VP8L", [0x2f])))],
    ["seeded picture", new Uint8Array(readFileSync("tests/support/pictures/refused.png"))],
    ["other seeded picture", new Uint8Array(readFileSync("tests/support/pictures/unsure.png"))],
  ])("keeps every byte of a %s with nothing extra in it", (_, bytes) => {
    const before = bytes.slice();
    expect(cleanPicture(bytes)).toEqual(before);
    expect(bytes).toEqual(before);
  });

  it("can be read from the middle of a bigger buffer", () => {
    for (const bytes of [jpegFile(), pngFile(), webpFile(vp8x(0), pixels)])
      expect(cleanPicture(join("xyz", bytes, "xyz").subarray(3, 3 + bytes.length))).toEqual(bytes);
  });

  it("takes in the real pictures the journeys send", () => {
    for (const path of ["src/stories/clips/ladder/maker-photo.jpg", "tests/support/sample-game/0.jpg", "docs/mockups/player/img/landing/friends-playing.png"]) {
      const clean = cleanPicture(readFileSync(path));
      expect(clean, path).not.toBeNull();
      expect(cleanPicture(clean!), path).toEqual(clean);
    }
  });
});

describe("extra data", () => {
  it("goes from a JPEG, and its pixels, colours and turn stay", () => {
    const small = segment(0xe0, "JFIF\0\x01\x02\0\0\x01\0\x01\x01\x01" + "abc");
    for (const little of [false, true]) {
      const extra = [
        small, segment(0xe0, "JFXX\0\x10" + PLACE), segment(0xe1, join("Exif\0\0", cameraNotes(6, little))),
        segment(0xe1, "http://ns.adobe.com/xap/1.0/\0" + PLACE), icc, segment(0xe2, "MPF\0" + PLACE), segment(0xed, "Photoshop 3.0\0" + PLACE),
        segment(0xee, "Adobe\0\x64\0\0\0\0\x01" + PLACE), segment(0xef, PLACE), segment(0xfe, PLACE), [0xff, 0xff],
      ];
      const sent = join(jpegFile({ before: extra, after: [segment(0xfe, PLACE), segment(0xda, [1, 1, 0, 0, 63, 0]), [9, 9]] }), PLACE, jpegFile());
      const clean = cleanPicture(sent);
      expect(has(clean, PLACE)).toBe(false);
      expect(clean).toEqual(jpegFile({ before: [JFIF, segment(0xe1, join("Exif\0\0", turned(6))), icc, adobe],
        after: [segment(0xda, [1, 1, 0, 0, 63, 0]), [9, 9]] }));
    }
  });

  it("goes from a PNG, and its colours, see-through parts, frames and turn stay", () => {
    const look = [chunk("iCCP", "colours\0\0x"), chunk("gAMA", [0, 0, 1, 1]), chunk("acTL", [0, 0, 0, 1, 0, 0, 0, 0]), chunk("tRNS", [0, 1])];
    const frames = [chunk("fcTL", new Array<number>(26).fill(1)), chunk("fdAT", [0, 0, 0, 1, 9])];
    const words = ["tEXt", "zTXt", "iTXt", "tIME", "caBX", "prVt"].map(name => chunk(name, PLACE));
    const sent = join(pngFile({ before: [...look, chunk("eXIf", cameraNotes(8)), ...words], after: [...frames, chunk("tEXt", PLACE)] }), PLACE);
    const clean = cleanPicture(sent);
    expect(has(clean, PLACE)).toBe(false);
    expect(clean).toEqual(pngFile({ before: [...look, chunk("eXIf", turned(8))], after: frames }));
  });

  it("goes from a WebP and from each of its frames, and its colours, see-through parts, frames and turn stay", () => {
    const colours = riff("ICCP", "colours"), clear = riff("ALPH", [1, 2, 3]), moves = riff("ANIM", [0, 0, 0, 0, 0, 0]);
    const extra = [riff("EXIF", join("Exif\0\0", cameraNotes(3, true))), riff("XMP ", PLACE), riff("made", PLACE)];
    const still = cleanPicture(join(webpFile(vp8x(0x3c), colours, clear, pixels, ...extra), PLACE));
    expect(has(still, PLACE)).toBe(false);
    expect(still).toEqual(webpFile(vp8x(0x38), colours, clear, pixels, riff("EXIF", turned(3))));
    const moving = cleanPicture(webpFile(vp8x(0x16), moves, frame(clear, pixels, riff("made", PLACE)), frame(pixels), riff("XMP ", PLACE)));
    expect(moving).toEqual(webpFile(vp8x(0x12), moves, frame(clear, pixels), frame(pixels)));
    expect(cleanPicture(webpFile(pixels, riff("EXIF", cameraNotes(6))))).toEqual(webpFile(pixels));
  });

  it("goes whole when the picture is the right way up, or its turn can't be read", () => {
    const notes = cameraNotes(6), far = notes.slice(), many = notes.slice(0, 22), odd = notes.slice();
    far.set([255, 255, 255, 255], 4);
    many.set([255, 255], 8);
    odd.set([0, 4], 24);
    for (const data of [cameraNotes(1), cameraNotes(0), cameraNotes(9), far, many, odd, notes.slice(0, 7), join("MM"), join(PLACE)]) {
      expect(cleanPicture(jpegFile({ before: [JFIF, segment(0xe1, join("Exif\0\0", data))] }))).toEqual(jpegFile());
      expect(cleanPicture(pngFile({ before: [chunk("eXIf", data)] }))).toEqual(pngFile());
      expect(cleanPicture(webpFile(vp8x(8), pixels, riff("EXIF", data)))).toEqual(webpFile(vp8x(0), pixels));
    }
  });

  it("leaves one turn, however many the file has", () => {
    const [six, three] = [6, 3].map(turn => join("Exif\0\0", cameraNotes(turn)));
    expect(cleanPicture(jpegFile({ before: [segment(0xe1, six!), segment(0xe1, three!)] })))
      .toEqual(jpegFile({ before: [segment(0xe1, join("Exif\0\0", turned(6)))] }));
    expect(cleanPicture(webpFile(vp8x(8), pixels, riff("EXIF", six!), riff("EXIF", three!))))
      .toEqual(webpFile(vp8x(8), pixels, riff("EXIF", turned(6))));
  });
});

describe("a file that can't be read part by part", () => {
  it("is refused wherever it is cut short", () => {
    for (const bytes of [jpegFile({ before: [JFIF, icc] }), pngFile({ before: [chunk("tEXt", PLACE)] }), webpFile(vp8x(2), frame(pixels))])
      for (let end = 0; end < bytes.length; end++) expect(cleanPicture(bytes.subarray(0, end)), String(end)).toBeNull();
  });

  it.each([
    ["no picture", join(PLACE)],
    ["a page", join("<!DOCTYPE html>")],
    ["a GIF", join("GIF89a", [1, 0, 1, 0, 0, 0, 0, 0x3b])],
    ["a JPEG with no parts", join([0xff, 0xd8, 0xff, 0xd9])],
    ["a JPEG with pixels but no size", join([0xff, 0xd8], segment(0xda, [1, 1, 0, 0, 63, 0]), [1, 0xff, 0xd9])],
    ["a JPEG part shorter than its own length", jpegFile({ before: [[0xff, 0xe1, 0, 1]] })],
    ["a JPEG part longer than the file", jpegFile({ before: [[0xff, 0xe1, 0xff, 0xff]] })],
    ["a JPEG with loose bytes", jpegFile({ before: [JFIF, "loose"] })],
    ["a JPEG part nobody knows", jpegFile({ before: [segment(0xf7, "x")] })],
    ["a PNG with no pixels", join(PNG_START, chunk("IHDR", new Array<number>(13).fill(1)), chunk("IEND"))],
    ["a PNG that doesn't start with its size", join(PNG_START, chunk("tEXt", "x"), pngFile().subarray(8))],
    ["a PNG with two sizes", pngFile({ before: [chunk("IHDR", new Array<number>(13).fill(1))] })],
    ["a PNG part longer than the file", pngFile({ before: [[255, 255, 255, 255], "tEXt"] })],
    ["a PNG part it can't be drawn without", pngFile({ before: [chunk("NEWx", "x")] })],
    ["a PNG with words in its last part", join(pngFile().subarray(0, -12), chunk("IEND", PLACE))],
    ["a WebP with no pixels", webpFile(vp8x(0))],
    ["a WebP part longer than the file", webpFile(pixels, "XMP ", [255, 255, 255, 255])],
    ["a WebP with loose bytes", webpFile(pixels, "loose")],
    ["a WebP with its size second", webpFile(pixels, vp8x(0))],
    ["a WebP with a short size", webpFile(riff("VP8X", [0, 0]), pixels)],
    ["a WebP with a short frame", webpFile(vp8x(2), riff("ANMF", [1, 2]))],
    ["a WebP with an empty frame", webpFile(vp8x(2), frame())],
    ["a WebP frame whose part runs past it", webpFile(vp8x(2), frame(join("VP8 ", [99, 0, 0, 0])), pixels)],
    ["a WebP frame inside a frame", webpFile(vp8x(2), frame(frame(pixels)))],
  ])("is refused: %s", (_, bytes) => {
    expect(cleanPicture(bytes)).toBeNull();
  });
});

it("gets through the biggest file made of nothing but tiny parts", () => {
  const fill = (part: Uint8Array) => new Uint8Array(Buffer.alloc(Math.floor(4_900_000 / part.length) * part.length, part));
  const notes = segment(0xe1, join("Exif\0\0", cameraNotes(1)));
  for (const part of [segment(0xfe, []), new Uint8Array([0xff]), notes])
    expect(cleanPicture(jpegFile({ before: [JFIF, fill(part)] }))).toEqual(jpegFile());
  for (const part of [chunk("prVt"), chunk("eXIf", cameraNotes(1))])
    expect(cleanPicture(pngFile({ before: [fill(part)] }))).toEqual(pngFile());
  expect(cleanPicture(webpFile(pixels, fill(riff("made"))))).toEqual(webpFile(pixels));
  const frames = fill(frame(riff("VP8L")));
  expect(cleanPicture(webpFile(vp8x(2), frames))).toEqual(webpFile(vp8x(2), frames));
}, 30_000);
