// A picture sent to us is cleaned of extra data before it is stored (src/lib/files/picture.ts). A person must not see the
// difference, so here each browser draws the sent picture and the clean one, and every pixel is compared.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { cleanPicture } from "../../src/lib/files/picture.ts";
import { cameraNotes, chunk, join, jpegColours, personalColours, PLACE, segment } from "../support/picture-files.ts";

const photo = new Uint8Array(readFileSync("tests/support/sample-game/0.jpg"));
/** The same photo without the colours it came with, which follow its first part. */
const bare = join(photo.subarray(0, 20), photo.subarray(494));
const picture = new Uint8Array(readFileSync("tests/support/pictures/unsure.png"));
const wide = personalColours();
/** As a camera writes it: its notes with the turn, a small copy, colours in several parts, words, and a second picture behind. */
const camera = (notes: Uint8Array) => join(bare.subarray(0, 2), segment(0xe1, join("Exif\0\0", notes)), segment(0xe0, "JFXX\0\x10" + PLACE),
  segment(0xe1, "http://ns.adobe.com/xap/1.0/\0" + PLACE), segment(0xe2, "MPF\0" + PLACE), ...jpegColours(wide, 200), segment(0xfe, PLACE),
  bare.subarray(2), photo);

/** How many numbers of the drawn pixels differ, by how much at most, and how big each picture is drawn. */
const compare = (page: Page, type: string, ...files: Uint8Array[]) => page.evaluate(async ({ type, files }) => {
  const drawn = [];
  for (const file of files) {
    // The whole file at once: an <img> takes it in bit by bit, and WebKit once drew one without its last rows.
    const image = await createImageBitmap(await (await fetch(`data:${type};base64,${file}`)).blob());
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [image.width, image.height];
    // The wide colours, where a lost profile would show.
    const context = canvas.getContext("2d", { colorSpace: "display-p3" })!;
    context.drawImage(image, 0, 0);
    drawn.push({ size: [canvas.width, canvas.height], pixels: context.getImageData(0, 0, canvas.width, canvas.height).data });
  }
  const [one, other] = drawn as [(typeof drawn)[number], (typeof drawn)[number]];
  let differ = 0, most = 0;
  one.pixels.forEach((value, at) => {
    const apart = Math.abs(value - other.pixels[at]!);
    if (apart) differ++;
    most = Math.max(most, apart);
  });
  return { sizes: [one.size, other.size], differ, most };
}, { type, files: files.map(file => Buffer.from(file).toString("base64")) });
const holds = (bytes: Uint8Array, text: string) => Buffer.from(bytes).includes(text, 0, "latin1");

test("a camera's photo looks the same once it is clean, pixel for pixel, and stays the way up it was", async ({ page }) => {
  for (const [turn, size] of [[1, [800, 450]], [6, [450, 800]]] as const) {
    const sent = camera(cameraNotes(turn)), clean = cleanPicture(sent)!;
    expect(await compare(page, "image/jpeg", sent, clean)).toEqual({ sizes: [size, size], differ: 0, most: 0 });
    for (const text of [PLACE, [...PLACE].join("\0"), "MadeUp-9"]) expect([holds(sent, text), holds(clean, text)], text).toEqual([true, false]);
    expect(clean.length).toBeLessThan(sent.length / 2 + 1000);
  }
  // Its colours are used: without them the same photo is drawn another way.
  expect((await compare(page, "image/jpeg", camera(cameraNotes(1)), bare)).differ).toBeGreaterThan(1000);
});

test("a photo that lost its end mark looks as it did whole", async ({ page }) => {
  expect(await compare(page, "image/jpeg", photo, cleanPicture(photo.subarray(0, -2))!)).toMatchObject({ differ: 0, most: 0 });
});

test("a picture with its own colours looks the same once it is clean, pixel for pixel", async ({ page }) => {
  // Right after its size, which is the first part.
  const sent = join(picture.subarray(0, 33), chunk("iCCP", join(PLACE, [0, 0], deflateSync(wide))), chunk("tEXt", "Place\0" + PLACE), picture.subarray(33));
  const clean = cleanPicture(sent)!;
  expect(await compare(page, "image/png", sent, clean)).toMatchObject({ differ: 0, most: 0 });
  expect([holds(sent, PLACE), holds(clean, PLACE)]).toEqual([true, false]);
  expect((await compare(page, "image/png", sent, picture)).differ).toBeGreaterThan(1000);
});
