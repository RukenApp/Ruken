export type VideoQuality = "auto" | "save" | "best";
const key = "rk_video_quality";
let visit: VideoQuality | undefined;

export function pickedVideoQuality(): VideoQuality {
  if (visit) return visit;
  try {
    const value = localStorage.getItem(key);
    return value === "save" || value === "best" ? value : "auto";
  } catch {
    return "auto";
  }
}

export function keepVideoQuality(choice: VideoQuality) {
  try {
    localStorage.setItem(key, choice);
    visit = undefined;
  } catch {
    // A blocked write may still leave an older value readable.
    visit = choice;
  }
}

export function qualityInput(
  saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ?? false,
) {
  const choice = pickedVideoQuality();
  return { saveData: choice === "auto" ? saver : choice === "save", best: choice === "best" };
}
