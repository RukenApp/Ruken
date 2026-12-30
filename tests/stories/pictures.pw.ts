// A picture sent to us is cleaned of extra data before it is stored (src/lib/files/picture.ts). A person must not see the
// difference, so here each browser draws the sent picture and the clean one, and every pixel is compared.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { cleanPicture } from "../../src/lib/files/picture.ts";
import {
  cameraNotes,
  chunk,
  join,
  jpegColours,
  personalColours,
  PLACE,
  PNG_START,
  riff,
  segment,
  vp8x,
  webpFile,
} from "../support/picture-files.ts";

const photo = new Uint8Array(readFileSync("tests/support/sample-game/0.jpg"));
/** The same photo without the colours it came with, which follow its first part. */
const bare = join(photo.subarray(0, 20), photo.subarray(494));
/** A PNG whose every corner has its own colour, so a lost turn, row or colour shows. */
const picture = join(
  PNG_START,
  chunk("IHDR", [0, 0, 0, 80, 0, 0, 0, 50, 8, 2, 0, 0, 0]),
  chunk(
    "IDAT",
    deflateSync(
      Uint8Array.from(
        Array.from({ length: 50 }, (_, y) => [
          0,
          ...Array.from({ length: 80 }, (_, x) => [x * 3, y * 5, 255 - x * 2]).flat(),
        ]).flat(),
      ),
    ),
  ),
  chunk("IEND"),
);
const wide = personalColours();
/** As a camera writes it: its notes with the turn, a small copy, colours in several parts, words, and a second picture behind. */
const camera = (notes: Uint8Array) =>
  join(
    bare.subarray(0, 2),
    segment(0xe1, join("Exif\0\0", notes)),
    segment(0xe0, "JFXX\0\x10" + PLACE),
    segment(0xe1, "http://ns.adobe.com/xap/1.0/\0" + PLACE),
    segment(0xe2, "MPF\0" + PLACE),
    ...jpegColours(wide, 200),
    segment(0xfe, PLACE),
    bare.subarray(2),
    photo,
  );

/** The pixels of two small WebP pictures, 48 by 27, made from the sample game's first two. */
const [small, second] = [
  "UklGRqoAAABXRUJQVlA4IJ4AAABQBQCdASowABsAPu1mrFAppSQiqrgMATAdiWMAy6QobtHSQ4LVMmNWsSOuDZX8WmqZdNAA/u/pILVY6Ayf5f0fPH9PwcOOTFtlA14L7HvXKTK6wZ1IzV0ostG0iHnbo3Cn1254bLZREowJut0x30wZllJVO2+r31Ju69aQbIdGgr3DkXdlDMcZaS54EB+RB9xgpT2TxJvx4OOhRAAAAA==",
  "UklGRrAAAABXRUJQVlA4IKQAAACQBQCdASowABsAPu1krU8ppSQiMBVaqTAdiUAWI/j4ksS/rAMnW5Q4QZYyi3Uh9m5lRQ8cYAD+7Qnd7trOMqDDyUOR4qBM1vrWCjXypD6NW97moGKEZOXEko5fAun1vFUB17InBRXtpZrnhstO/ETkpKyyrE0DtEsAuHFBiY0q/Pzvv0Esag7f9ypFjTwm7KLPynbvqPIri1LlTKUZaHk7uz0AAA==",
].map(text => new Uint8Array(Buffer.from(text, "base64")).subarray(12)) as [Uint8Array, Uint8Array];
const movingFrame = (...parts: Uint8Array[]) =>
  riff("ANMF", join([0, 0, 0, 0, 0, 0, 47, 0, 0, 26, 0, 0, 100, 0, 0, 2], ...parts));

/** How many numbers of the drawn pixels differ, by how much at most, and how big each picture is drawn. */
const compare = (page: Page, type: string, ...files: Uint8Array[]) => compareFrame(page, type, 0, ...files);
const compareFrame = (page: Page, type: string, frame: number, ...files: Uint8Array[]) =>
  page.evaluate(
    async ({ type, frame, files }) => {
      const drawn = [];
      for (const file of files) {
        // The whole file at once: an <img> takes it in bit by bit, and WebKit once drew one without its last rows.
        const blob = await (await fetch(`data:${type};base64,${file}`)).blob();
        const decoder = frame ? new ImageDecoder({ type, data: await blob.arrayBuffer() }) : null;
        const image = await createImageBitmap(decoder ? (await decoder.decode({ frameIndex: frame })).image : blob);
        const canvas = document.createElement("canvas");
        [canvas.width, canvas.height] = [image.width, image.height];
        // The wide colours, where a lost profile would show. Drawn without the graphics card (`willReadFrequently`), where WebKit
        // rounds one and the same photo in two ways.
        const context = canvas.getContext("2d", { colorSpace: "display-p3", willReadFrequently: true })!;
        context.drawImage(image, 0, 0);
        drawn.push({
          size: [canvas.width, canvas.height],
          pixels: context.getImageData(0, 0, canvas.width, canvas.height).data,
        });
      }
      const [one, other] = drawn as [(typeof drawn)[number], (typeof drawn)[number]];
      let differ = 0,
        most = 0;
      one.pixels.forEach((value, at) => {
        const apart = Math.abs(value - other.pixels[at]!);
        if (apart) differ++;
        most = Math.max(most, apart);
      });
      return { sizes: [one.size, other.size], differ, most };
    },
    { type, frame, files: files.map(file => Buffer.from(file).toString("base64")) },
  );
const holds = (bytes: Uint8Array, text: string) => Buffer.from(bytes).includes(text, 0, "latin1");

test("a camera's photo looks the same once it is clean, pixel for pixel, and stays the way up it was", async ({
  page,
}) => {
  for (const [turn, size] of [
    [1, [800, 450]],
    [6, [450, 800]],
  ] as const) {
    const sent = camera(cameraNotes(turn)),
      clean = cleanPicture(sent)!;
    expect(await compare(page, "image/jpeg", sent, clean)).toEqual({ sizes: [size, size], differ: 0, most: 0 });
    for (const text of [PLACE, [...PLACE].join("\0"), "MadeUp-9"])
      expect([holds(sent, text), holds(clean, text)], text).toEqual([true, false]);
    expect(clean.length).toBeLessThan(sent.length / 2 + 1000);
  }
  // Its colours are used: without them the same photo is drawn another way.
  expect((await compare(page, "image/jpeg", camera(cameraNotes(1)), bare)).differ).toBeGreaterThan(1000);
});

test("a photo that lost its end mark looks as it did whole", async ({ page }) => {
  expect(await compare(page, "image/jpeg", photo, cleanPicture(photo.subarray(0, -2))!)).toMatchObject({
    differ: 0,
    most: 0,
  });
});

test("a picture with its own colours looks the same once it is clean, pixel for pixel", async ({ page }) => {
  // Right after its size, which is the first part.
  const sent = join(
    picture.subarray(0, 33),
    chunk("iCCP", join(PLACE, [0, 0], deflateSync(wide))),
    chunk("tEXt", "Place\0" + PLACE),
    picture.subarray(33),
  );
  const clean = cleanPicture(sent)!;
  expect(await compare(page, "image/png", sent, clean)).toMatchObject({ differ: 0, most: 0 });
  expect([holds(sent, PLACE), holds(clean, PLACE)]).toEqual([true, false]);
  expect((await compare(page, "image/png", sent, picture)).differ).toBeGreaterThan(1000);
});

test("a turned PNG and a turned WebP look the same once they are clean, and stay the way up they were", async ({
  page,
  browserName,
}) => {
  const notes = cameraNotes(6),
    flat = picture.subarray(33);
  const png = (...parts: Uint8Array[]) => join(picture.subarray(0, 33), ...parts, flat);
  const webp = (flags: number, notes: Uint8Array) =>
    webpFile(vp8x(0x20 | flags, 48, 27), riff("ICCP", wide), small, riff("EXIF", notes), riff("XMP ", PLACE));
  for (const [type, sent] of [
    ["image/png", png(chunk("eXIf", notes), chunk("tEXt", "Place\0" + PLACE))],
    // No browser reads a turn behind the word that starts it in a JPEG, so the clean one mustn't turn either.
    ["image/png", png(chunk("eXIf", join("Exif\0\0", notes)))],
    ["image/webp", webp(8, notes)],
    ["image/webp", webp(8, join("Exif\0\0", notes))],
    // Nor one that the WebP doesn't say it has.
    ["image/webp", webp(0, notes)],
  ] as const) {
    const clean = cleanPicture(sent)!,
      { sizes, ...drawn } = await compare(page, type, sent, clean);
    expect(drawn).toEqual({ differ: 0, most: 0 });
    expect(sizes[1]).toEqual(sizes[0]);
    expect([holds(sent, PLACE), holds(clean, PLACE)]).toEqual([true, false]);
  }
  // The turn is used: without it the same picture lies the other way. WebKit on Linux never turns a PNG.
  if (browserName === "chromium")
    expect((await compare(page, "image/png", png(chunk("eXIf", notes)), picture)).sizes).toEqual([
      [50, 80],
      [80, 50],
    ]);
});

test("a moving picture looks the same once it is clean, frame for frame", async ({ page }) => {
  const words = riff("made", PLACE);
  const sent = webpFile(
    vp8x(0x26, 48, 27),
    riff("ICCP", wide),
    riff("ANIM", [0, 0, 0, 0, 0, 0]),
    movingFrame(small, words),
    movingFrame(second, words),
    riff("XMP ", PLACE),
  );
  const clean = cleanPicture(sent)!;
  expect([holds(sent, PLACE), holds(clean, PLACE)]).toEqual([true, false]);
  // Not every browser can show a page a later frame. All of them draw the first.
  const frames = (await page.evaluate(() => "ImageDecoder" in window)) ? [0, 1] : [0];
  for (const frame of frames)
    expect(await compareFrame(page, "image/webp", frame, sent, clean), String(frame)).toEqual({
      sizes: [
        [48, 27],
        [48, 27],
      ],
      differ: 0,
      most: 0,
    });
  // The frames aren't the same picture, so a lost or swapped one would show.
  const [one, other] = [small, second].map(pixels => webpFile(pixels)) as [Uint8Array, Uint8Array];
  expect((await compare(page, "image/webp", one, other)).differ).toBeGreaterThan(1000);
});

test("a PNG that lost its end looks as it did whole", async ({ page }) => {
  for (const cut of [4, 8, 12])
    expect(
      await compare(page, "image/png", picture, cleanPicture(picture.subarray(0, -cut))!),
      String(cut),
    ).toMatchObject({ differ: 0, most: 0 });
});
