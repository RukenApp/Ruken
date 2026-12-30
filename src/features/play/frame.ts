// What a game's frame may do. A game is untrusted code from a maker, so it runs in a sandboxed frame on an address of
// its own (the game gate), and gets only the powers below.

/**
 * Scripts, its own storage (the address is its own, so it never reaches Ruken's) and pointer lock. Nothing that could
 * take the page over: no navigating the top page, no pop-ups, no forms, no dialogs, no downloads.
 */
export const GAME_FRAME_SANDBOX = "allow-scripts allow-same-origin allow-pointer-lock";

/** What a game may ask the browser for. The last two are for a game that copies and shares a link. */
export const GAME_FRAME_ALLOW = "gamepad; fullscreen; autoplay; clipboard-write; web-share";

type Browser = { gpu?: unknown; userAgentData?: { platform: string; brands: { brand: string; version: string }[] } };

/**
 * Whether this browser gives an Unreal game its threads inside Ruken's page, and WebGPU to draw with. It is Chromium alone: the
 * header the gate sends came to it in version 137, and on Android in 146. No other browser has it (December 2026).
 * A link opened inside another Android app opens in a WebView, which calls itself Chromium and doesn't have it.
 */
export function runsUnreal({ gpu, userAgentData: says } = navigator as Browser) {
  return (
    !!gpu &&
    !!says &&
    !says.brands.some(({ brand }) => brand === "Android WebView") &&
    says.brands.some(
      ({ brand, version }) => brand === "Chromium" && +version >= (says.platform === "Android" ? 146 : 137),
    )
  );
}
