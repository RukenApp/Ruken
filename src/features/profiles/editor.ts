import type { FileStore } from "../../lib/files/store.ts";
import { pickProfileWords } from "../../lib/words/profiles/index.ts";
import { validHandle, suggestHandles } from "../accounts/accounts.ts";
import { bannerKeyFor, bannerUrl } from "./banner.ts";
import { sectionOrder, validSections } from "./sections.ts";
import { RESERVED_HANDLES } from "./handle.ts";
import { readLink, type LinkInput } from "./links.ts";
import { askCheck, ownPictures, type Checkers } from "./checks.ts";
import { isPhotoContentType, isPhotoKey, photoKeyFor, photoProblem, photoUrl } from "./photo.ts";
import { editorRepository } from "./repository.ts";
import { offeredTheme } from "./themes.ts";

type Result = { problem: string; suggestions?: string[] } | null;

export function pageEditor(userId: string, files: FileStore, checkers: Checkers, rows = editorRepository(userId),
  languages: readonly string[] = []) {
  const words = pickProfileWords(languages).makerPage;
  const free = async (handle: string) => !RESERVED_HANDLES.has(handle) && await rows.free(handle);
  const missing = { problem: words.missing };
  async function picture(kind: "photo" | "banner", upload: { bytes: Uint8Array; contentType: string } | null,
    random = () => crypto.randomUUID().replaceAll("-", "").slice(-16)): Promise<Result> {
    if (!upload) {
      const { old, retired } = await rows.clearPicture(kind);
      await discard(kind, old, retired);
      return null;
    }
    const problem = photoProblem(upload, words);
    if (problem || !isPhotoContentType(upload.contentType)) return { problem: problem ?? words.photoType };
    const key = (kind === "banner" ? bannerKeyFor : photoKeyFor)(random(), upload.contentType);
    if (kind === "photo" && !isPhotoKey(key)) throw new Error("Invalid photo key");
    await files.put(key, upload.bytes);
    const { id, retired } = await rows.addPicture(kind, key).catch(async error => {
      await files.delete(key);
      throw error;
    });
    const found = await askCheck(() => checkers.pictures.check({ ...upload, kind }));
    await discard(kind, await rows.settle(id, kind, checkers.pictures.name, found), retired);
    return null;
  }
  /** Runs after the commit, so a file that is still on the page is never deleted. */
  async function discard(kind: "photo" | "banner", old: string | null, retired: { id: string; key: string }[]) {
    if (old && (kind === "banner" ? bannerUrl(old) : isPhotoKey(old))) await files.delete(old);
    if (!retired.length) return;
    for (const { key } of retired) await files.delete(key);
    await rows.forget(retired.map(row => row.id));
  }
  return {
    async read() {
      const { fresh, ...page } = await rows.read();
      const up = { photo: photoUrl(page.photoKey), banner: bannerUrl(page.bannerKey) };
      return { ...page, ...up, own: ownPictures(up, fresh), sections: sectionOrder(page.sections, page.maker) };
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
        const to = index + (action === "up" ? -1 : 1);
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
      if (!RESERVED_HANDLES.has(handle) && await rows.update({ handle })) return null;
      return { problem: words.taken, suggestions: await suggestHandles(handle, free) };
    },
    async name(raw: string): Promise<Result> {
      const name = raw.replace(/[\u200B-\u200D\u2060\uFEFF]/g, "").trim();
      if (!name || name.includes("\0") || [...name].length > 40) return { problem: words.name };
      await rows.update({ name });
      return null;
    },
    async oneLine(raw: string): Promise<Result> {
      const oneLine = raw.trim();
      if (oneLine.includes("\0") || [...oneLine].length > 100) return { problem: words.line };
      await rows.update({ oneLine });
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
      const { saved, check } = await rows.saveLink(link, id);
      if (!saved) return id === undefined ? { problem: words.limit } : missing;
      if (check) await rows.settle(check, "link", checkers.links.name, await askCheck(() => checkers.links.check({ url: link.url })));
      return null;
    },
    async hidden(id: string, hidden: boolean): Promise<Result> {
      return (await rows.hide(id, hidden)).count ? null : missing;
    },
    async move(id: string, direction: "up" | "down"): Promise<Result> {
      return await rows.move(id, direction) ? null : missing;
    },
    async remove(id: string): Promise<Result> {
      return (await rows.remove(id)).count ? null : missing;
    },
    async takeDown(address: string): Promise<Result> {
      const handle = address.trim().replace(/^(?:https:\/\/)?(?:ruken\.io\/)?@?/, "");
      return await rows.update({ listed: false }, handle) ? null : { problem: words.confirm };
    },
    putBack: () => rows.update({ listed: true }),
  };
}
