import { expect, it } from "bun:test";
import { keepVideoQuality, pickedVideoQuality, qualityInput } from "../../../src/lib/files/video-quality.ts";

it("uses the browser saver only on Auto and keeps the choice on this device", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const values = new Map([["rk_video_quality", "low"]]);
  try {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (key: string) => values.get(key),
        setItem: (key: string, value: string) => values.set(key, value),
      },
    });
    expect(pickedVideoQuality()).toBe("auto");
    expect(qualityInput(true)).toEqual({ saveData: true, best: false });
    keepVideoQuality("best");
    expect(values.get("rk_video_quality")).toBe("best");
    expect(qualityInput(true)).toEqual({ saveData: false, best: true });
    keepVideoQuality("save");
    expect(qualityInput(false)).toEqual({ saveData: true, best: false });
    keepVideoQuality("auto");
    expect(qualityInput(false)).toEqual({ saveData: false, best: false });
    Object.defineProperty(globalThis, "localStorage", {
      get() {
        throw new Error("disabled");
      },
    });
    keepVideoQuality("best");
    expect(pickedVideoQuality()).toBe("best");
    keepVideoQuality("auto");
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
