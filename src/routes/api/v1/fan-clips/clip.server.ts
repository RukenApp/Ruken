import { LIMITS, type FileAnswer, type NoClip } from "../../../../features/creators/creators.ts";
import { pickCreatorsWords } from "../../../../lib/words/creators/index.ts";
import { problem } from "../api.server.ts";

export const words = pickCreatorsWords("en");
const { post: w } = words;

export function refused(code: NoClip | Exclude<FileAnswer, "taken" | "missing">, file = false) {
  const messages = {
    age: w.young,
    game: w.game.no,
    off: w.game.off,
    type: w.file.unreadable,
    size: w.file.tooBig,
    sample: w.file.sample,
    most: w.file.total,
    break: w.rest,
    busy: w.limit.everyone,
    at_once: w.limit.going(LIMITS.atOnce),
    kept: w.limit.kept(LIMITS.kept),
    hour: w.limit.hour(LIMITS.anHour),
    day: file ? w.file.daily : w.limit.day(LIMITS.aDay),
  };
  const retry = code === "hour" ? 3600 : code === "day" || code === "busy" ? 86400 : 0;
  const status = retry ? 429 : code === "size" ? 413 : code === "age" ? 403 : file && code !== "break" ? 400 : 409;
  const response = problem(status, messages[code]);
  if (retry) response.headers.set("retry-after", String(retry));
  return response;
}
