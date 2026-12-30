import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { deflateSync, inflateSync } from "node:zlib";
import { cleanPicture } from "../../../src/lib/files/picture.ts";
import {
  cameraNotes,
  chunk,
  colourProfile,
  JFIF,
  join,
  jpegColours,
  jpegFile,
  personalColours,
  PLACE,
  PNG_START,
  pngFile,
  riff,
  segment,
  vp8x,
  webpFile,
  WIDE,
} from "../../support/picture-files.ts";

/** Exif data with a turn in it and nothing else, written out by hand. */
const turned = (turn: number) =>
  Buffer.from(`4d4d002a00000008000101120003000000010${String(turn).padStart(3, "0")}000000000000`, "hex");
const has = (bytes: Uint8Array | null, text: string) => Buffer.from(bytes!).includes(text, 0, "latin1");
const colours = colourProfile(WIDE),
  [icc] = jpegColours(colours) as [Uint8Array];
const pngColours = (profile: Uint8Array, name = "ICC") =>
  chunk("iCCP", join(name, [0, 0], deflateSync(profile, { level: 9 })));
const adobe = segment(0xee, "Adobe\0\x64\0\0\0\0\x01");
const pixels = riff("VP8 ", [0, 0, 0, 0x9d, 1, 0x2a, 0x80, 2, 0x80, 2, 7]);
const frame = (...parts: Uint8Array[]) => riff("ANMF", join(new Array<number>(16).fill(5), ...parts));

describe("a clean picture", () => {
  it.each([
    ["JPEG", jpegFile({ before: [JFIF, adobe, icc] })],
    ["PNG", pngFile({ before: [pngColours(colours)] })],
    ["WebP", webpFile(pixels)],
    ["WebP with see-through parts", webpFile(vp8x(0x30), riff("ICCP", colours), riff("ALPH", [1, 2, 3]), pixels)],
    [
      "moving WebP",
      webpFile(
        vp8x(0x12),
        riff("ANIM", [0, 0, 0, 0, 0, 0]),
        frame(riff("ALPH", [1]), pixels),
        frame(riff("VP8L", [0x2f])),
      ),
    ],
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
    for (const path of [
      "src/stories/clips/ladder/maker-photo.jpg",
      "tests/support/sample-game/0.jpg",
      "docs/mockups/player/img/landing/friends-playing.png",
    ]) {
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
        small,
        segment(0xe0, "JFXX\0\x10" + PLACE),
        segment(0xe1, join("Exif\0\0", cameraNotes(6, little))),
        segment(0xe1, "http://ns.adobe.com/xap/1.0/\0" + PLACE),
        icc,
        segment(0xe2, "MPF\0" + PLACE),
        segment(0xed, "Photoshop 3.0\0" + PLACE),
        segment(0xee, "Adobe\0\x64\0\0\0\0\x01" + PLACE),
        segment(0xef, PLACE),
        segment(0xfe, PLACE),
        [0xff, 0xff],
      ];
      const sent = join(
        jpegFile({ before: extra, after: [segment(0xfe, PLACE), segment(0xda, [1, 1, 0, 0, 63, 0]), [9, 9]] }),
        PLACE,
        jpegFile(),
      );
      const clean = cleanPicture(sent);
      expect(has(clean, PLACE)).toBe(false);
      expect(clean).toEqual(
        jpegFile({
          before: [JFIF, segment(0xe1, join("Exif\0\0", turned(6))), icc, adobe],
          after: [segment(0xda, [1, 1, 0, 0, 63, 0]), [9, 9]],
        }),
      );
    }
  });

  it("goes from a PNG, and its colours, see-through parts, frames and turn stay", () => {
    const look = [
      pngColours(colours),
      chunk("gAMA", [0, 0, 1, 1]),
      chunk("acTL", [0, 0, 0, 1, 0, 0, 0, 0]),
      chunk("tRNS", [0, 1]),
    ];
    const frames = [chunk("fcTL", new Array<number>(26).fill(1)), chunk("fdAT", [0, 0, 0, 1, 9])];
    const words = ["tEXt", "zTXt", "iTXt", "tIME", "caBX", "prVt"].map(name => chunk(name, PLACE));
    const sent = join(
      pngFile({ before: [...look, chunk("eXIf", cameraNotes(8)), ...words], after: [...frames, chunk("tEXt", PLACE)] }),
      PLACE,
    );
    const clean = cleanPicture(sent);
    expect(has(clean, PLACE)).toBe(false);
    expect(clean).toEqual(pngFile({ before: [...look, chunk("eXIf", turned(8))], after: frames }));
  });

  it("goes from a WebP and from each of its frames, and its colours, see-through parts, frames and turn stay", () => {
    const wide = riff("ICCP", colours),
      clear = riff("ALPH", [1, 2, 3]),
      moves = riff("ANIM", [0, 0, 0, 0, 0, 0]);
    const extra = [riff("EXIF", join("Exif\0\0", cameraNotes(3, true))), riff("XMP ", PLACE), riff("made", PLACE)];
    const still = cleanPicture(join(webpFile(vp8x(0x3c), wide, clear, pixels, ...extra), PLACE));
    expect(has(still, PLACE)).toBe(false);
    expect(still).toEqual(webpFile(vp8x(0x38), wide, clear, pixels, riff("EXIF", turned(3))));
    const moving = cleanPicture(
      webpFile(vp8x(0x16), moves, frame(clear, pixels, riff("made", PLACE)), frame(pixels), riff("XMP ", PLACE)),
    );
    expect(moving).toEqual(webpFile(vp8x(0x12), moves, frame(clear, pixels), frame(pixels)));
    expect(cleanPicture(webpFile(pixels, riff("EXIF", cameraNotes(6))))).toEqual(webpFile(pixels));
  });

  it("goes whole when the picture is the right way up, or its turn can't be read", () => {
    const notes = cameraNotes(6),
      far = notes.slice(),
      many = notes.slice(0, 22),
      odd = notes.slice();
    far.set([255, 255, 255, 255], 4);
    many.set([255, 255], 8);
    odd.set([0, 4], 24);
    for (const data of [
      cameraNotes(1),
      cameraNotes(0),
      cameraNotes(9),
      far,
      many,
      odd,
      notes.slice(0, 7),
      join("MM"),
      join(PLACE),
    ]) {
      expect(cleanPicture(jpegFile({ before: [JFIF, segment(0xe1, join("Exif\0\0", data))] }))).toEqual(jpegFile());
      expect(cleanPicture(pngFile({ before: [chunk("eXIf", data)] }))).toEqual(pngFile());
      expect(cleanPicture(webpFile(vp8x(8), pixels, riff("EXIF", data)))).toEqual(webpFile(vp8x(0), pixels));
    }
  });

  it("leaves the first turn, however many the file has, even one that says nothing", () => {
    for (const [first, second] of [
      [6, 3],
      [1, 6],
      [0, 6],
    ]) {
      const [one, other] = [first!, second!].map(turn => join("Exif\0\0", cameraNotes(turn))) as [
          Uint8Array,
          Uint8Array,
        ],
        stays = first === 6;
      expect(cleanPicture(jpegFile({ before: [JFIF, segment(0xe1, one), segment(0xe1, other)] }))).toEqual(
        jpegFile({ before: [JFIF, ...(stays ? [segment(0xe1, join("Exif\0\0", turned(6)))] : [])] }),
      );
      expect(
        cleanPicture(pngFile({ before: [first!, second!].map(turn => chunk("eXIf", cameraNotes(turn))) })),
      ).toEqual(pngFile({ before: stays ? [chunk("eXIf", turned(6))] : [] }));
      expect(cleanPicture(webpFile(vp8x(8), pixels, riff("EXIF", one), riff("EXIF", other)))).toEqual(
        stays ? webpFile(vp8x(8), pixels, riff("EXIF", turned(6))) : webpFile(vp8x(0), pixels),
      );
    }
    expect(
      cleanPicture(
        jpegFile({ before: [JFIF, segment(0xe1, "Exif\0\0MM"), segment(0xe1, join("Exif\0\0", cameraNotes(6)))] }),
      ),
    ).toEqual(jpegFile());
  });

  it("turns no picture that wasn't turned before", () => {
    // In a PNG the notes start at once, and a WebP says first that it has them. Screens pass over any others.
    expect(cleanPicture(pngFile({ before: [chunk("eXIf", join("Exif\0\0", cameraNotes(6)))] }))).toEqual(pngFile());
    expect(cleanPicture(webpFile(vp8x(0x30), riff("ICCP", colours), pixels, riff("EXIF", cameraNotes(6))))).toEqual(
      webpFile(vp8x(0x30), riff("ICCP", colours), pixels),
    );
    // A WebP's are read with and without the word that starts a JPEG's.
    for (const start of ["", "Exif\0\0"])
      expect(cleanPicture(webpFile(vp8x(8), pixels, riff("EXIF", join(start, cameraNotes(6))))), start).toEqual(
        webpFile(vp8x(8), pixels, riff("EXIF", turned(6))),
      );
  });
});

describe("a colour profile", () => {
  const personal = personalColours(),
    said = [PLACE, [...PLACE].join("\0"), "MadeUp-9", "Mira", "0123456789abcdef"];
  const profileOf = (clean: Uint8Array | null) => {
    const bytes = Buffer.from(clean!),
      at = bytes.indexOf("iCCP");
    return new Uint8Array(inflateSync(bytes.subarray(at + 9, at + 4 + bytes.readUInt32BE(at - 4))));
  };
  /** Each part of a profile, by its name. */
  const parts = (profile: Uint8Array) => {
    const bytes = Buffer.from(profile);
    return Object.fromEntries(
      Array.from({ length: bytes.readUInt32BE(128) }, (_, n) => 132 + n * 12).map(at => [
        bytes.toString("latin1", at, at + 4),
        bytes
          .subarray(bytes.readUInt32BE(at + 4), bytes.readUInt32BE(at + 4) + bytes.readUInt32BE(at + 8))
          .toString("latin1"),
      ]),
    );
  };

  it("keeps its colours and loses its words, its date and what it was made with, in every kind of picture", () => {
    for (const text of said) expect(has(personal, text), text).toBe(true);
    const clean = profileOf(cleanPicture(pngFile({ before: [pngColours(personal, PLACE)] })));
    for (const text of said) expect(has(clean, text), text).toBe(false);
    expect(clean.subarray(24, 36)).toEqual(new Uint8Array(12));
    expect(clean.length).toBe(personal.length);
    const [before, after] = [parts(personal), parts(clean)];
    for (const [name] of WIDE) expect(after[name], name).toBe(before[name]!);
    for (const name of ["desc", "cprt", "mmod"])
      expect(after[name]!.replaceAll("\0", ""), name).toBe({ desc: "mluc\f", cprt: "text", mmod: "" }[name]!);
    expect(cleanPicture(pngFile({ before: [pngColours(personal, PLACE)] }))).toEqual(
      pngFile({ before: [pngColours(clean)] }),
    );
    expect(cleanPicture(webpFile(vp8x(0x20), riff("ICCP", personal), pixels))).toEqual(
      webpFile(vp8x(0x20), riff("ICCP", clean), pixels),
    );
    // Cut in several parts, whichever way round they come, with words that run on from one into the next.
    for (const most of [65_519, 200, 150, 7])
      for (const order of [(all: Uint8Array[]) => all, (all: Uint8Array[]) => all.toReversed()])
        expect(cleanPicture(jpegFile({ before: [JFIF, ...order(jpegColours(personal, most))] })), String(most)).toEqual(
          jpegFile({ before: [JFIF, ...order(jpegColours(clean, most))] }),
        );
    // A second profile, cut the same way or another way, is cleaned by itself.
    for (const [one, other] of [
      [200, 200],
      [200, 65_519],
      [65_519, 65_519],
    ] as const) {
      const both = (profile: Uint8Array) =>
        jpegFile({ before: [JFIF, ...jpegColours(profile, one), ...jpegColours(profile, other)] });
      expect(cleanPicture(both(personal)), `${one} ${other}`).toEqual(both(clean));
    }
  });

  it("is blank when no screen could read it, and takes nothing else of the picture with it", () => {
    const many = personal.slice(),
      long = personal.slice(0, 200),
      unsigned = personal.slice();
    many.set([255, 255, 255, 255], 128);
    unsigned.set([0], 36);
    for (const odd of [many, long, unsigned, join(PLACE), join([])]) {
      expect(cleanPicture(jpegFile({ before: [JFIF, ...jpegColours(odd)] }))).toEqual(
        jpegFile({ before: [JFIF, ...jpegColours(new Uint8Array(odd.length))] }),
      );
      expect(cleanPicture(webpFile(vp8x(0x20), riff("ICCP", odd), pixels))).toEqual(
        webpFile(vp8x(0x20), riff("ICCP", new Uint8Array(odd.length)), pixels),
      );
      expect(cleanPicture(pngFile({ before: [pngColours(odd)] }))).toEqual(
        pngFile({ before: [pngColours(new Uint8Array(odd.length))] }),
      );
    }
    // A part that says it lies over the header or past the end isn't followed there.
    for (const at of [0, 24, 0x7fffffff, 0xffffffff]) {
      const astray = personal.slice();
      new DataView(astray.buffer).setUint32(132 + 2 * 12 + 4, at);
      expect(has(cleanPicture(webpFile(vp8x(0x20), riff("ICCP", astray), pixels)), PLACE), String(at)).toBe(false);
    }
  });

  it("has at most 255 pieces in a JPEG, and any piece after those is blank", () => {
    const pieces = (profile: Uint8Array, count: number) =>
      Array.from({ length: count }, () => jpegColours(profile)[0]!);
    const clean = profileOf(cleanPicture(pngFile({ before: [pngColours(personal)] })));
    expect(cleanPicture(jpegFile({ before: [JFIF, ...pieces(personal, 258)] }))).toEqual(
      jpegFile({ before: [JFIF, ...pieces(clean, 255), ...pieces(new Uint8Array(personal.length), 3)] }),
    );
  });

  it("goes from a PNG when it can't be unpacked or unpacks to too much, and only the first counts", () => {
    const huge = pngColours(new Uint8Array(4_000_001));
    for (const odd of [chunk("iCCP", join("x", [0, 0], PLACE)), chunk("iCCP", PLACE), chunk("iCCP"), huge])
      expect(cleanPicture(pngFile({ before: [odd, pngColours(personal)] }))).toEqual(pngFile());
  });
});

describe("a file that can't be read part by part", () => {
  it("is refused wherever a WebP is cut short, and wherever a PNG is before its pixels end", () => {
    const png = pngFile({ before: [chunk("tEXt", PLACE)] });
    for (const [bytes, whole] of [
      [png, png.length - 12],
      [webpFile(vp8x(2), frame(pixels)), Infinity],
    ] as const)
      for (let end = 0; end < Math.min(bytes.length, whole); end++)
        expect(cleanPicture(bytes.subarray(0, end)), String(end)).toBeNull();
  });

  it("is taken in when it is a PNG that stops after its pixels, and gets the end it lacks", () => {
    const words = chunk("tEXt", PLACE),
      png = pngFile({ after: [words] });
    for (let end = png.length - 12 - words.length; end < png.length; end++)
      expect(cleanPicture(png.subarray(0, end)), String(end)).toEqual(pngFile());
    // More pixels had begun, so some of them are gone.
    const more = pngFile({ after: [chunk("IDAT", [1, 2, 3])] });
    for (let end = more.length - 12 - 7; end < more.length - 12; end++)
      expect(cleanPicture(more.subarray(0, end)), String(end)).toBeNull();
    // A frame that was cut goes, and the ones before it stay.
    const frames = [chunk("fcTL", new Array<number>(26).fill(1)), chunk("fdAT", [0, 0, 0, 1, 9])];
    expect(cleanPicture(pngFile({ after: [...frames, ...frames] }).subarray(0, -14))).toEqual(
      pngFile({ after: [...frames, frames[0]!] }),
    );
  });

  it("is taken in when it is a JPEG that stops after some of its pixels, and gets the end it lacks", () => {
    const whole = jpegFile({
      before: [JFIF, icc],
      after: [segment(0xc4, [0, ...Array<number>(17).fill(1)]), segment(0xda, [1, 1, 0, 0, 63, 0]), [9, 9]],
    });
    const first =
      whole.length -
      jpegFile({
        before: [],
        after: [segment(0xc4, [0, ...Array<number>(17).fill(1)]), segment(0xda, [1, 1, 0, 0, 63, 0]), [9, 9]],
      }).length;
    const pixelsAt = first + 2 + 69 + 13 + 10;
    for (let end = 0; end < whole.length; end++) {
      const clean = cleanPicture(whole.subarray(0, end));
      if (end <= pixelsAt) expect(clean, String(end)).toBeNull();
      else {
        const kept = clean!.length - 2;
        expect(clean!.subarray(0, kept), String(end)).toEqual(whole.subarray(0, kept));
        expect(clean!.subarray(kept), String(end)).toEqual(new Uint8Array([0xff, 0xd9]));
      }
    }
    expect(cleanPicture(whole.subarray(0, -2))).toEqual(whole);
  });

  it("keeps the fill bytes inside a JPEG's pixels, and finds the end behind them", () => {
    const filled = (...pixels: number[]) => join(jpegFile().subarray(0, -10), pixels, [0xff, 0xd9]);
    for (const run of [
      [1, 0xff, 0xff, 0xd0, 4],
      [0xff, 0xff, 0xff, 0, 5],
      [1, 0xff, 0, 0xff, 0xff, 0xff, 0xd7, 2],
    ])
      expect(cleanPicture(filled(...run))).toEqual(filled(...run));
    expect(cleanPicture(join(filled(1, 2, 0xff, 0xff), PLACE))).toEqual(filled(1, 2));
  });

  it("is taken in without the loose bytes between a JPEG's parts", () => {
    const table = segment(0xc4, [0, ...Array<number>(17).fill(1)]);
    expect(
      cleanPicture(jpegFile({ before: [JFIF, PLACE, [0xff, 0], [0xff, 0xd3], [0xff, 0xff], table, "x"] })),
    ).toEqual(jpegFile({ before: [JFIF, table] }));
  });

  it.each([
    ["no picture", join(PLACE)],
    ["a page", join("<!DOCTYPE html>")],
    ["a GIF", join("GIF89a", [1, 0, 1, 0, 0, 0, 0, 0x3b])],
    ["a JPEG with no parts", join([0xff, 0xd8, 0xff, 0xd9])],
    ["a JPEG with pixels but no size", join([0xff, 0xd8], segment(0xda, [1, 1, 0, 0, 63, 0]), [1, 0xff, 0xd9])],
    ["a JPEG with no pixels in its run", join(jpegFile().subarray(0, -10), [0xff, 0xd9])],
    ["a JPEG part shorter than its own length", jpegFile({ before: [[0xff, 0xe1, 0, 1]] })],
    ["a JPEG part longer than the file", jpegFile({ before: [[0xff, 0xe1, 0xff, 0xff]] })],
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
  const fill = (part: Uint8Array) =>
    new Uint8Array(Buffer.alloc(Math.floor(4_900_000 / part.length) * part.length, part));
  const notes = segment(0xe1, join("Exif\0\0", cameraNotes(1)));
  for (const part of [segment(0xfe, []), new Uint8Array([0xff]), new Uint8Array([1]), notes, segment(0xe1, "Exif\0")])
    expect(cleanPicture(jpegFile({ before: [JFIF, fill(part)] }))).toEqual(jpegFile());
  for (const part of [chunk("prVt"), chunk("eXIf", cameraNotes(1)), chunk("iCCP")])
    expect(cleanPicture(pngFile({ before: [fill(part)] }))).toEqual(pngFile());
  expect(cleanPicture(webpFile(pixels, fill(riff("made"))))).toEqual(webpFile(pixels));
  const [part] = jpegColours(new Uint8Array(1)) as [Uint8Array],
    blanks = fill(part);
  expect(cleanPicture(jpegFile({ before: [JFIF, blanks] }))).toEqual(jpegFile({ before: [JFIF, blanks] }));
  const frames = fill(frame(riff("VP8L")));
  expect(cleanPicture(webpFile(vp8x(2), frames))).toEqual(webpFile(vp8x(2), frames));
}, 30_000);
