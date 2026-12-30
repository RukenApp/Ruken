import { describe, expect, it } from "bun:test";
import { GAME_FRAME_ALLOW, GAME_FRAME_SANDBOX, runsUnreal } from "../../../src/features/play/frame.ts";

describe("a game's frame", () => {
  it("is sandboxed to run its own scripts, keep its own storage and lock the pointer, and nothing else", () => {
    expect(GAME_FRAME_SANDBOX).toBe("allow-scripts allow-same-origin allow-pointer-lock");
  });

  it("may not take the page, open windows, send forms, pop up, download or turn the screen", () => {
    for (const power of [
      "allow-top-navigation",
      "allow-popups",
      "allow-forms",
      "allow-modals",
      "allow-downloads",
      "allow-orientation-lock",
    ]) {
      expect(GAME_FRAME_SANDBOX).not.toContain(power);
    }
  });

  // The last two are new: FloorFifty copies and shares a link.
  it("lets a game ask for a gamepad, full screen, sound, the clipboard and sharing", () => {
    expect(GAME_FRAME_ALLOW).toBe("gamepad; fullscreen; autoplay; clipboard-write; web-share");
  });
});

it("knows which browsers can run an Unreal game", () => {
  const chromium = (version: string, platform = "macOS", brand = "Chromium") => ({
    gpu: {},
    userAgentData: {
      platform,
      brands: [
        { brand: "Not?A_Brand", version: "999" },
        { brand, version },
      ],
    },
  });
  expect(runsUnreal(chromium("137"))).toBe(true);
  expect(runsUnreal(chromium("136"))).toBe(false);
  expect(runsUnreal(chromium("146", "Android"))).toBe(true);
  expect(runsUnreal(chromium("145", "Android"))).toBe(false);
  expect(runsUnreal({ ...chromium("159"), gpu: undefined })).toBe(false);
  // What opens a link inside another Android app.
  const inApp = chromium("159", "Android");
  inApp.userAgentData.brands.push({ brand: "Android WebView", version: "159" });
  expect(runsUnreal(inApp)).toBe(false);
  // Safari and Firefox say nothing of themselves here.
  expect(runsUnreal({ gpu: {} })).toBe(false);
});
