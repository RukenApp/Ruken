// Safari takes a clip off the screen as soon as its page goes, but keeps the rest of the old page there until the next one is
// drawn, so the clip's place turned black (over a second before Search, whose box waits for the keyboard). So a clip that is
// about to go leaves a picture of its last frame in its place. The feed shows that frame again when someone comes back to it.

export type Held = { poster: string | null; at: number; picture: HTMLCanvasElement };
let last: Held | undefined;

/** The frame the feed was left on. Only the way back asks for it, once: on a later visit the clip begins anew. */
export function takeFrame(): Held | undefined {
  const frame = last;
  last = undefined;
  return frame;
}

/** Two frames on, what was just put on the page has been drawn. A hidden window draws none, and must not hold anyone up. */
const drawn = () =>
  new Promise<void>(done => {
    setTimeout(done, 100);
    requestAnimationFrame(() => requestAnimationFrame(() => done()));
  });

/** Puts the picture over each clip on screen, until `gone`. Nothing when there is no clip. */
export function holdClips(gone: Promise<unknown>): Promise<void> | undefined {
  const pictures: HTMLCanvasElement[] = [];
  last = undefined;
  for (const clip of document.querySelectorAll<HTMLVideoElement>(".clip > video")) {
    const { top, bottom, width } = clip.getBoundingClientRect();
    if (clip.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !width || bottom <= 0 || top >= innerHeight) continue;
    // One that broke is dimmed behind its card.
    if (clip.closest('[data-state="failed"]')) continue;
    const picture = document.createElement("canvas");
    picture.width = clip.videoWidth;
    picture.height = clip.videoHeight;
    picture.getContext("2d")?.drawImage(clip, 0, 0);
    clip.after(picture);
    pictures.push(picture);
    if (clip.closest("[data-current=true]"))
      last = { poster: clip.getAttribute("poster"), at: clip.currentTime, picture };
  }
  if (!pictures.length) return;
  // The page may stay after all, when another press overtakes this one. Its clip plays on.
  const clear = () => pictures.forEach(picture => picture.remove());
  gone.then(clear, clear);
  return drawn();
}
