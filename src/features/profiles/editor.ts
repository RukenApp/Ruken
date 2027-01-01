import { pickWords } from "../../lib/words/index.ts";
import { cleanPicture } from "../../lib/files/picture.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { askCheck } from "../../lib/server/picture-check.ts";
import { pickProfileWords } from "../../lib/words/profiles/index.ts";
import { posesAsRuken, suggestHandles, validHandle } from "../accounts/accounts.ts";
import { bannerKeyFor, bannerUrl } from "./banner.ts";
import { sectionOrder, sectionsHere, validSections } from "./sections.ts";
import { isOff, type Hidden } from "../../lib/hidden.ts";
import { RESERVED_HANDLES } from "./handle.ts";
import { readLink, type LinkInput } from "./links.ts";
import { ownPictures, type Checkers } from "./checks.ts";
import { isPhotoContentType, isPhotoKey, photoKeyFor, photoProblem, photoUrl } from "./photo.ts";
import { editorRepository } from "./repository.ts";
import { offeredTheme } from "./themes.ts";

type Result = { problem: string; suggestions?: string[] } | null;

export function pageEditor(
  userId: string,
  files: FileStore,
  checkers: Checkers & { hides?: ReadonlySet<Hidden> },
  rows = editorRepository(userId),
  languages: readonly string[] = [],
) {
  const { makerPage: words, takenDown } = pickProfileWords(languages);
  const missing = { problem: words.missing };
  /** Saves words of theirs, which wait for a look once they are new. */
  const write = (data: { handle: string } | { name: string } | { oneLine: string }, handle?: string) =>
    rows.update(data, handle, checkers.looker);
  async function picture(
    kind: "photo" | "banner",
    upload: { bytes: Uint8Array; contentType: string } | null,
    random = () => crypto.randomUUID().replaceAll("-", "").slice(-16),
  ): Promise<Result> {
    if (!upload) {
      await discard(kind, await rows.clearPicture(kind));
      return null;
    }
    // Only a maker's page has a picture of its own for now. What someone has up already stays until they take it off.
    if (isOff(checkers, "pictures") && !(await rows.read()).makes) return { problem: words.makersOnly };
    const problem = photoProblem(upload, words);
    if (problem || !isPhotoContentType(upload.contentType)) return { problem: problem ?? words.photoType };
    // Cleaned of extra data first, so what is checked is what is stored.
    const bytes = cleanPicture(upload.bytes);
    if (!bytes) return { problem: words.photoBad };
    const key = (kind === "banner" ? bannerKeyFor : photoKeyFor)(random(), upload.contentType);
    if (kind === "photo" && !isPhotoKey(key)) throw new Error("Invalid photo key");
    // The row first: a file no row names is served to anyone, so a request that dies here must leave a row, not a file.
    const id = await rows.addPicture(kind, key);
    try {
      await files.put(key, bytes);
    } catch (error) {
      // The store can keep a file and still throw, and a person can let it in before the last try. Then it is up.
      if (await rows.dropPicture(id)) return null;
      await discard(kind, [{ key, id }]);
      throw error;
    }
    const found = await askCheck(() => checkers.pictures.check({ ...upload, bytes, kind }));
    const { lost, unused } = await rows.settle(id, kind, checkers.pictures.name, found, checkers.looker);
    await discard(kind, lost ? [...unused, { key, id }] : unused);
    return null;
  }
  /** Runs after the commit, so a file that is still on the page is never deleted. */
  async function discard(kind: "photo" | "banner", unused: { key: string; id?: string }[]) {
    for (const { key } of unused) if (kind === "banner" ? bannerUrl(key) : isPhotoKey(key)) await files.delete(key);
    await rows.forget(unused);
  }
  return {
    async read() {
      const { fresh, ...page } = await rows.read();
      const up = { photo: photoUrl(page.photoKey), banner: bannerUrl(page.bannerKey) };
      return {
        ...page,
        ...up,
        own: ownPictures(up, fresh),
        sections: sectionOrder(page.sections, page.maker, checkers.hides),
      };
    },
    async section(id: string, action: string): Promise<Result> {
      const page = await rows.read();
      const section = sectionOrder(null, page.maker).find(item => item === id);
      if (!section) return { problem: words.sections };
      const next = sectionOrder(page.sections, page.maker);
      const index = next.indexOf(section);
      if (action === "show") {
        if (index < 0) next.push(section);
      } else if (action === "hide") {
        if (index >= 0) next.splice(index, 1);
      } else if (action === "up" || action === "down") {
        // It goes past the next one that shows. A section that is off for now keeps its place in the list.
        const seen = sectionsHere(next, checkers.hides ?? new Set()),
          other = seen[seen.indexOf(section) + (action === "up" ? -1 : 1)],
          to = other ? next.indexOf(other) : -1;
        if (index < 0 || !next[to]) return { problem: words.sections };
        next.splice(index, 1);
        next.splice(to, 0, section);
      } else return { problem: words.sections };
      await rows.sections(next);
      return null;
    },
    async sections(value: unknown): Promise<Result> {
      if (!validSections(value)) return { problem: words.sections };
      await rows.sections(value);
      return null;
    },
    async handle(handle: string): Promise<Result> {
      if (!validHandle(handle)) return { problem: words.address };
      // A reserved address saves only on the page that already has it.
      if (await write({ handle }, RESERVED_HANDLES.has(handle) ? handle : undefined)) return null;
      return { problem: words.taken, suggestions: await suggestHandles(handle, rows.free) };
    },
    async name(raw: string): Promise<Result> {
      const name = raw.replace(/[\u200B-\u200D\u2060\uFEFF]/g, "").trim();
      if (!name || name.includes("\0") || [...name].length > 40) return { problem: words.name };
      if (name !== (await rows.nameNow()) && posesAsRuken(name)) return { problem: words.ourname };
      await write({ name });
      return null;
    },
    async oneLine(raw: string): Promise<Result> {
      const oneLine = raw.trim();
      if (oneLine.includes("\0") || [...oneLine].length > 100) return { problem: words.line };
      await write({ oneLine });
      return null;
    },
    async theme(themeId: number): Promise<Result> {
      if (themeId !== 0 && !offeredTheme(themeId)) return { problem: words.theme };
      await rows.update({ themeId });
      return null;
    },
    photo: picture.bind(null, "photo"),
    banner: picture.bind(null, "banner"),
    async link(input: LinkInput, id?: string): Promise<Result> {
      const link = readLink(input, words);
      if ("problem" in link) return link;
      const { saved, check } = await rows.saveLink(link, id, checkers.looker);
      if (!saved) return id === undefined ? { problem: words.limit } : missing;
      if (check)
        await rows.settle(
          check,
          "link",
          checkers.links.name,
          await askCheck(() => checkers.links.check({ url: link.url })),
          checkers.looker,
        );
      return null;
    },
    async hidden(id: string, hidden: boolean): Promise<Result> {
      return (await rows.hide(id, hidden)).count ? null : missing;
    },
    async move(id: string, direction: "up" | "down"): Promise<Result> {
      return (await rows.move(id, direction)) ? null : missing;
    },
    async remove(id: string): Promise<Result> {
      return (await rows.remove(id)).count ? null : missing;
    },
    async takeDown(address: string): Promise<Result> {
      const handle = address.trim().replace(/^(?:https:\/\/)?(?:ruken\.io\/)?@?/, "");
      return (await rows.update({ listed: false }, handle)) ? null : { problem: words.confirm };
    },
    /** Changes nothing while Ruken has the page down. */
    putBack: async (): Promise<Result> =>
      (await rows.putBack()) ? null : { problem: pickWords(languages).common.sentence(takenDown.title) },
  };
}
