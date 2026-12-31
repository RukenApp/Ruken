import type { ClipGame } from "../../creators/creators.browser.ts";
import type { CreatorsWords } from "../../../lib/words/creators/index.ts";
import { together } from "../../../lib/words/together.ts";
import { timedFetch } from "../../../lib/machines/budget.ts";

export interface Start {
  games: ClipGame[];
  picked: ClipGame | null;
  post: string | null;
  says: string;
  replace: boolean;
  uploaded?: boolean;
  name: string;
  young: boolean;
  preview: boolean;
  bounds: {
    bytes: number;
    least: number;
    most: number;
    letters: number;
    atOnce: number;
    anHour: number;
    aDay: number;
    kept: number;
  };
}

export const endpoint = "/api/creators/posts";
export class Refused extends Error {}

export async function write(post: string | null, data: object, signal: AbortSignal): Promise<string> {
  const response = await timedFetch(post ? endpoint + "/" + post : endpoint, {
    method: post ? "PUT" : "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
    signal,
  });
  if (response.status === 204 && post) return post;
  if (response.status === 403 || response.status === 404) throw new Refused("changed");
  const answer = (await response.json().catch(() => null)) as { id?: string; problem?: string } | null;
  if (response.ok && answer?.id) return answer.id;
  if (answer?.problem || response.status === 409) throw new Refused(answer?.problem ?? "changed");
  throw new Error();
}

/** The browser owns the file. Only a blob address goes to the video element. */
export function measure(url: string, signal: AbortSignal) {
  return new Promise<{ ms: number; wide: boolean }>((resolve, reject) => {
    const video = document.createElement("video");
    const finish = () => {
      video.onloadedmetadata = video.onerror = null;
      signal.removeEventListener("abort", finish);
      if (video.videoWidth && Number.isFinite(video.duration))
        resolve({ ms: Math.round(video.duration * 1000), wide: video.videoWidth > video.videoHeight });
      else reject(new Refused("type"));
      video.removeAttribute("src");
      video.load();
    };
    signal.addEventListener("abort", finish);
    video.preload = "metadata";
    video.onloadedmetadata = video.onerror = finish;
    video.src = url;
  });
}

/** XHR reports actual bytes sent and lets Stop cancel the body even after the draft is made. */
export function upload(post: string, file: File, signal: AbortSignal, progress: (value: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    const stop = () => request.abort();
    request.open("PUT", endpoint + "/" + post + "/file");
    request.responseType = "json";
    request.upload.onprogress = event => progress(event.loaded / file.size);
    request.onloadend = () => {
      signal.removeEventListener("abort", stop);
      const problem = (request.response as { problem?: string } | null)?.problem;
      if (request.status === 204) resolve();
      else if (problem || request.status === 403 || request.status === 404) reject(new Refused(problem ?? "changed"));
      else reject(new Error());
    };
    signal.addEventListener("abort", stop);
    request.send(file);
  });
}

export function explain(
  code: string,
  game: string,
  { post: w, changed, locale }: CreatorsWords,
  sentence: (line: string) => string,
  bounds: Start["bounds"],
  file: boolean,
) {
  switch (code) {
    case "age":
      return w.young;
    case "game":
      return w.game.no;
    case "off":
      return w.game.isOff(game);
    case "size":
      return together(
        sentence(w.file.tooBig),
        w.file.tooBigLine(
          new Intl.NumberFormat(locale, { style: "unit", unit: "megabyte", unitDisplay: "short" }).format(
            bounds.bytes / 1_000_000,
          ),
        ),
      );
    case "type":
      return together(sentence(w.file.unreadable), w.file.unreadableLine);
    case "sample":
      return w.file.sample;
    case "most":
      return w.file.total;
    case "day":
      return file ? w.file.daily : w.limit.day(bounds.aDay);
    case "hour":
      return w.limit.hour(bounds.anHour);
    case "kept":
      return w.limit.kept(bounds.kept);
    case "at_once":
      return w.limit.going(bounds.atOnce);
    case "busy":
      return w.limit.everyone;
    case "break":
      return w.rest;
    default:
      return changed;
  }
}
