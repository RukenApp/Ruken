import { describe, expect, test } from "bun:test";
import { tarGz } from "../../support/tar.ts";
import {
  PHOTO_KEY,
  recordLadder,
  LADDER_RETRY_MS,
  LADDER_TRIES,
  clipLook,
  clipsToEncode,
  clipsWithLook,
  deleteLadderOf,
  dropClipLook,
  encoderOver,
  failedMarkOf,
  failureOf,
  fanFacts,
  isFanClipKey,
  isLadderKey,
  factsKeyOf,
  makeLadder,
  makeFanLadder,
  ladderFolderOf,
  lookFolderOf,
  type Encoder,
} from "../../../src/features/games/ladders.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";

const CLIP = "clips/abcdefghij/upright-0123456789abcdef.mp4";
const FOLDER = "clips/abcdefghij/mp4/upright-0123456789abcdef/";
const VIDEO = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 1, 2, 3]);
const NOW = Date.UTC(2026, 11, 4, 12);

async function tarOf(files: Record<string, string>) {
  const bytes = await tarGz(Object.entries(files).map(([path, content]) => ({ path: `./${path}`, content })));
  return new Blob([bytes]).stream();
}

const FACTS = { width: 360, height: 640, durationMs: 5000, hasAudio: false, sizes: [240, 360] };
const LADDER = {
  "facts.json": JSON.stringify(FACTS),
  "240.mp4": "small",
  "360.mp4": "x".repeat(150001),
  "poster.jpg": "poster",
};

describe("a fan clip on the line", () => {
  const key = "fan/abcdefghijklmnopqrstuvwx/2/original.mov",
    folder = ladderFolderOf(key);
  const pieces = { ...LADDER, "facts.json": JSON.stringify({ ...FACTS, durationMs: 15_000 }), "look/001.jpg": "first" };
  const filesForFan = async () => {
    const files = new MemoryFileStore();
    await files.put(key, VIDEO);
    return files;
  };

  test("only its own route can serve a size, and a late alarm leaves it alone after the original goes", async () => {
    const files = await filesForFan();
    expect(isFanClipKey(key)).toBe(true);
    for (const wrong of [key.replace("/2/", "/0/"), key.replace("/2/", "/../"), key + ".txt", CLIP])
      expect(isFanClipKey(wrong)).toBe(false);
    expect(isLadderKey(folder + "240.mp4")).toBe(false);
    const deps = { files, now: () => NOW, encode: () => tarOf({ ...pieces, "a.mp4": "no", "look/no.jpg": "no" }) };
    expect(await makeFanLadder(deps, key)).toBe("done");
    expect((await files.list(folder)).sort()).toEqual(
      Object.keys(pieces)
        .map(name => folder + name)
        .sort(),
    );
    expect(await fanFacts(files, key)).toMatchObject({ tries: 1, durationMs: 15_000 });
    expect((await clipLook(files, key))?.stills).toHaveLength(1);
    await files.delete(key);
    const before = files.keys();
    expect(await makeLadder(deps, key)).toBe("made");
    expect(files.keys()).toEqual(before);
    await files.put(key, VIDEO);
    await deleteLadderOf(files, key);
    expect(await makeFanLadder(deps, key)).toBe("done");
    expect(await files.head(folder + "240.mp4")).not.toBeNull();
  });

  test.each(["look/001.jpg", "look/sound.m4a"])("a missing %s leaves no facts mark", async missing => {
    const files = await filesForFan();
    const encode = () =>
      tarOf({
        ...pieces,
        "facts.json": JSON.stringify({ ...FACTS, durationMs: 15_000, hasAudio: true }),
        "look/sound.m4a": "voice",
        [missing]: "",
      });
    expect(await makeFanLadder({ files, now: () => NOW, encode }, key)).toBe("retry");
    expect(await files.list(folder)).toEqual([failedMarkOf(key)]);
  });

  test("a partial tar leaves only its try, and the next complete one publishes once", async () => {
    const files = await filesForFan(),
      deps = { files, now: () => NOW };
    const encode = () => tarOf({ ...pieces, "360.mp4": "" });
    expect(await makeFanLadder({ ...deps, encode }, key)).toBe("retry");
    expect(await files.list(folder)).toEqual([failedMarkOf(key)]);
    expect(await makeFanLadder({ ...deps, encode: () => tarOf(pieces) }, key)).toBe("done");
    expect(await fanFacts(files, key)).toMatchObject({ tries: 2 });
    expect(await failureOf(files, key)).toBeNull();
  });

  test.each(["too_short", "too_long", "too_slow", "unreadable"])("%s is final on the first try", async why => {
    const files = await filesForFan();
    const encode = encoderOver(
      {
        fetch: (async () =>
          new Response(null, { status: 422, headers: { "x-refused": why } })) as unknown as typeof fetch,
      },
      "http://encoder",
      new AbortController().signal,
    );
    for (let i = 0; i < 2; i++) expect(await makeFanLadder({ files, encode, now: () => NOW }, key)).toBe("done");
    expect(await failureOf(files, key)).toEqual({ tries: 1, at: NOW, why });
    expect(await files.list(folder)).toEqual([failedMarkOf(key)]);
  });
});

/** An encoder that answers LADDER and counts the bytes it was sent, with a hook run before it answers. */
function encoderOf(before: () => Promise<void> = () => Promise.resolve()) {
  const sent: number[] = [];
  const encode: Encoder = async original => {
    sent.push((await new Response(original).arrayBuffer()).byteLength);
    await before();
    return tarOf(LADDER);
  };
  return { encode, sent };
}

async function storeWithClip(): Promise<MemoryFileStore> {
  const files = new MemoryFileStore();
  await files.put(CLIP, VIDEO);
  return files;
}

async function textOf(files: MemoryFileStore, key: string): Promise<string | null> {
  const found = await files.get(key);
  return found === null ? null : new Response(found.body).text();
}

describe("where a clip's ladder is kept", () => {
  test("in a folder of its own clip, beside the clip, with the marks inside it", () => {
    expect(ladderFolderOf(CLIP)).toBe(FOLDER);
    expect(factsKeyOf(CLIP)).toBe(`${FOLDER}facts.json`);
    expect(failedMarkOf(CLIP)).toBe(`${FOLDER}failed`);
  });

  test("only the five sizes and poster may be served", () => {
    for (const name of ["240.mp4", "360.mp4", "480.mp4", "720.mp4", "1080.mp4", "poster.jpg"])
      expect(isLadderKey(FOLDER + name)).toBe(true);
    for (const name of [
      "facts.json",
      "failed",
      "999.mp4",
      "../240.mp4",
      "240/0.mp4",
      "main.m3u8",
      "look/001.jpg",
      "look/sound.m4a",
    ])
      expect(isLadderKey(FOLDER + name)).toBe(false);
    expect(isLadderKey(CLIP)).toBe(false);
    expect(isLadderKey(FOLDER.replace("upright", "sideways") + "240.mp4")).toBe(false);
  });

  test("only exact maker photo keys are public", () => {
    for (const ext of ["jpg", "png", "webp"]) expect(PHOTO_KEY.test("photos/0123456789abcdef." + ext)).toBe(true);
    for (const name of [
      "0123456789abcdef.svg",
      "0123456789abcdef.html",
      "0123456789abcdef.png.exe",
      "123456789abcdef.png",
      "0123456789ABCDEF.png",
      "x/0123456789abcdef.png",
      "0123456789abcdef0.png",
    ])
      expect(PHOTO_KEY.test("photos/" + name)).toBe(false);
  });
});

test("records only a completed ladder against the original clip key", async () => {
  const files = await storeWithClip();
  const calls: unknown[] = [];
  const repo = {
    async updateGameClip(key: string, data: unknown) {
      calls.push([key, data]);
    },
  };
  await recordLadder(repo, files, CLIP);
  expect(calls).toEqual([]);
  await makeLadder({ files, encode: encoderOf().encode, now: () => NOW }, CLIP);
  await recordLadder(repo, files, CLIP);
  expect(calls).toEqual([[CLIP, { width: 360, height: 640, durationMs: 5000, ladder: [240, 360] }]]);
});

describe("encoding a clip", () => {
  test("stores every file of the ladder and writes the facts mark last", async () => {
    const files = await storeWithClip();
    const { encode, sent } = encoderOf();

    expect(await makeLadder({ files, encode, now: () => NOW }, CLIP)).toBe("made");

    expect(sent).toEqual([VIDEO.length]);
    for (const [name, content] of Object.entries(LADDER)) expect(await textOf(files, `${FOLDER}${name}`)).toBe(content);
    expect(files.keys().at(-1)).toBe(factsKeyOf(CLIP));
  });

  test("does nothing for a clip that is not stored, or a key that is not a clip's", async () => {
    const files = new MemoryFileStore();
    const { encode, sent } = encoderOf();

    expect(await makeLadder({ files, encode, now: () => NOW }, CLIP)).toBe("gone");
    expect(await makeLadder({ files, encode, now: () => NOW }, "files/abc/index.html")).toBe("gone");

    expect(sent).toEqual([]);
    expect(files.keys()).toEqual([]);
  });

  test("keeps only the files a ladder may have", async () => {
    const files = await storeWithClip();
    const encode: Encoder = () => tarOf({ ...LADDER, "../../escape": "x", "240/run.sh": "x" });

    expect(await makeLadder({ files, encode, now: () => NOW }, CLIP)).toBe("made");

    expect(files.keys().filter(key => !key.startsWith(FOLDER) && key !== CLIP)).toEqual([]);
    expect(await files.head(`${FOLDER}240/run.sh`)).toBeNull();
  });

  test("a ladder with no facts fails, and leaves no piece and no facts mark", async () => {
    const files = await storeWithClip();
    const encode: Encoder = () => tarOf({ "240.mp4": "piece" });

    expect(await makeLadder({ files, encode, now: () => NOW, log: () => undefined }, CLIP)).toBe("failed");

    expect(await files.head(factsKeyOf(CLIP))).toBeNull();
    expect(await files.list(FOLDER)).toEqual([failedMarkOf(CLIP)]);
  });

  test("a failure is marked with its count and time, and the count goes up on the next one", async () => {
    const files = await storeWithClip();
    const encode: Encoder = () => Promise.reject(new Error("ffmpeg stopped"));
    const lines: string[] = [];
    const deps = { files, encode, now: () => NOW, log: (line: string) => void lines.push(line) };

    expect(await makeLadder(deps, CLIP)).toBe("failed");
    expect(JSON.parse((await textOf(files, failedMarkOf(CLIP))) ?? "")).toEqual({ tries: 1, at: NOW });
    expect(await makeLadder(deps, CLIP)).toBe("failed");
    expect(JSON.parse((await textOf(files, failedMarkOf(CLIP))) ?? "")).toEqual({ tries: 2, at: NOW });
    expect(lines.join("\n")).toContain(CLIP);
    expect(lines.join("\n")).toContain("ffmpeg stopped");
  });

  test("a clip removed while it is encoded leaves nothing behind", async () => {
    const files = await storeWithClip();
    const { encode } = encoderOf(() => files.delete(CLIP));

    expect(await makeLadder({ files, encode, now: () => NOW }, CLIP)).toBe("gone");

    expect(files.keys()).toEqual([]);
  });

  test("a clip removed between its pieces and its facts mark leaves nothing behind", async () => {
    const files = await storeWithClip();
    const { encode } = encoderOf();
    // The removal comes as the facts mark is written: the job's last look at the clip finds it gone.
    const put = files.put.bind(files);
    files.put = async (key, bytes) => {
      await put(key, bytes);
      if (key === factsKeyOf(CLIP)) await files.delete(CLIP);
    };

    expect(await makeLadder({ files, encode, now: () => NOW }, CLIP)).toBe("gone");

    expect(files.keys()).toEqual([]);
  });
});

describe("removing a clip's ladder", () => {
  test("deletes the facts mark first, then every file of the ladder", async () => {
    const files = await storeWithClip();
    await makeLadder({ files, encode: encoderOf().encode, now: () => NOW }, CLIP);
    const deleted: string[] = [];
    const remove = files.delete.bind(files);
    files.delete = key => (deleted.push(key), remove(key));

    await deleteLadderOf(files, CLIP);

    expect(deleted[0]).toBe(factsKeyOf(CLIP));
    expect(await files.list(FOLDER)).toEqual([]);
  });

  test("goes with the clip whenever the clip's file is removed", async () => {
    const files = await storeWithClip();
    await makeLadder({ files, encode: encoderOf().encode, now: () => NOW }, CLIP);

    await files.delete(CLIP);
    expect(await makeLadder({ files, encode: encoderOf().encode, now: () => NOW }, CLIP)).toBe("gone");

    expect(files.keys()).toEqual([]);
  });
});

describe("the hourly pick", () => {
  const OTHER = "clips/abcdefghij/wide-fedcba9876543210.webm";
  const THIRD = "clips/klmnopqrst/upright-00000000000000ff.mov";

  test("picks every stored clip with no facts mark, and none that is ready", async () => {
    const files = await storeWithClip();
    await files.put(OTHER, VIDEO);
    await files.put(THIRD, VIDEO);
    await files.put(factsKeyOf(OTHER), new Uint8Array());

    expect((await clipsToEncode(files, NOW)).sort()).toEqual([CLIP, THIRD].sort());
  });

  test("tries a failed clip again an hour after its last failure, up to three tries in all", async () => {
    const files = await storeWithClip();
    const mark = (tries: number, at: number) =>
      files.put(failedMarkOf(CLIP), new TextEncoder().encode(JSON.stringify({ tries, at })));

    await mark(1, NOW - LADDER_RETRY_MS + 1);
    expect(await clipsToEncode(files, NOW)).toEqual([]);
    await mark(1, NOW - LADDER_RETRY_MS);
    expect(await clipsToEncode(files, NOW)).toEqual([CLIP]);
    await mark(LADDER_TRIES - 1, NOW - LADDER_RETRY_MS);
    expect(await clipsToEncode(files, NOW)).toEqual([CLIP]);
    await mark(LADDER_TRIES, NOW - 10 * LADDER_RETRY_MS);
    expect(await clipsToEncode(files, NOW)).toEqual([]);
  });

  test("never picks a still, a mark or a piece", async () => {
    const files = new MemoryFileStore();
    await files.put("clips/abcdefghij/stills/upright-0123456789abcdef/0s-540.jpg", VIDEO);
    await files.put(`${FOLDER}240/0.m4s`, VIDEO);

    expect(await clipsToEncode(files, NOW)).toEqual([]);
  });

  test("picks at most the given number in one run", async () => {
    const files = await storeWithClip();
    await files.put(OTHER, VIDEO);
    await files.put(THIRD, VIDEO);

    expect(await clipsToEncode(files, NOW, 2)).toHaveLength(2);
  });
});

test("an incomplete tar cannot publish facts even when they arrive first", async () => {
  const files = await storeWithClip();
  const encode = () => tarOf({ ...LADDER, "360.mp4": "" });
  expect(await makeLadder({ files, encode, now: () => NOW, log: () => {} }, CLIP)).toBe("failed");
  expect(await files.list(FOLDER)).toEqual([failedMarkOf(CLIP)]);
});

describe("what our AI looks at in a clip", () => {
  const SILENT = { "look/002.jpg": "second", "look/001.jpg": "first" },
    LOOK = { ...SILENT, "look/sound.m4a": "words" };
  const made = async (facts: Partial<typeof FACTS>, look: Record<string, string>, wanted = true) => {
    const files = await storeWithClip(),
      encode: Encoder = () => tarOf({ ...LADDER, ...look, "facts.json": JSON.stringify({ ...FACTS, ...facts }) });
    expect(await makeLadder({ files, encode, now: () => NOW, look: wanted }, CLIP)).toBe("made");
    return files;
  };
  const read = async (files: MemoryFileStore) => {
    const look = await clipLook(files, CLIP),
      text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
    return (
      look && {
        stills: look.stills.map(({ bytes, contentType }) => [text(bytes), contentType]),
        sound: look.sound && [text(look.sound.bytes), look.sound.ms],
      }
    );
  };
  const stills = [
    ["first", "image/jpeg"],
    ["second", "image/jpeg"],
  ];

  test("is kept in order beside the sizes, and goes alone or with them", async () => {
    const files = await made({ hasAudio: true }, LOOK);
    expect([await read(files), await clipsWithLook(files)]).toEqual([{ stills, sound: ["words", 5000] }, [CLIP]]);
    await dropClipLook(files, CLIP);
    expect([await read(files), await clipsWithLook(files)]).toEqual([null, []]);
    expect(files.keys().sort()).toEqual([CLIP, ...Object.keys(LADDER).map(name => FOLDER + name)].sort());
    const other = await made({ hasAudio: true }, LOOK);
    await deleteLadderOf(other, CLIP);
    expect(other.keys()).toEqual([CLIP]);
  });

  test("is not kept unless it was asked for", async () => {
    expect(await (await made({}, LOOK, false)).list(lookFolderOf(CLIP))).toEqual([]);
    const asked: (string | null)[] = [];
    const encode = encoderOver({
      fetch: (async (_: unknown, init?: RequestInit) => {
        asked.push(new Headers(init?.headers).get("x-look"));
        return new Response("x");
      }) as unknown as typeof fetch,
    });
    for (const look of [undefined, false, true]) await encode(new Blob(["x"]).stream(), look);
    expect(asked).toEqual([null, null, "1"]);
  });

  test("has no sound when the clip has none", async () => {
    expect(await read(await made({ hasAudio: false }, SILENT))).toEqual({ stills, sound: null });
  });

  test("is nothing at all when a part is missing or the clip goes on after it", async () => {
    expect(await read(await made({ hasAudio: true }, SILENT))).toBeNull();
    expect(await read(await made({ hasAudio: true }, { "look/sound.m4a": "words" }))).toBeNull();
    expect(await read(await made({ hasAudio: true, durationMs: 61_001 }, LOOK))).toBeNull();
    expect(await clipLook(await storeWithClip(), CLIP)).toBeNull();
  });
});

test("streams the exact lengths and clears a previous failure on success", async () => {
  const files = await storeWithClip();
  await files.put(failedMarkOf(CLIP), VIDEO);
  const put = files.putStream.bind(files);
  const lengths: number[] = [];
  files.putStream = (key, body, size) => {
    lengths.push(size);
    return put(key, body, size);
  };
  expect(await makeLadder({ files, encode: encoderOf().encode, now: () => NOW }, CLIP)).toBe("made");
  expect(lengths).toEqual([5, 150001, 6]);
  expect(await files.head(failedMarkOf(CLIP))).toBeNull();
});

test("rejects null facts.json with Invalid ladder facts", async () => {
  const files = new MemoryFileStore();
  await files.put(factsKeyOf(CLIP), new TextEncoder().encode("null"));
  const repo = { async updateGameClip() {} };
  await expect(recordLadder(repo, files, CLIP)).rejects.toThrow("Invalid ladder facts.");
});
