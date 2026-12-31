/** What someone has in front of them besides the screen: a mouse, or a gamepad the browser has seen a press on. */
export interface Hands {
  mouse: boolean;
  pad: boolean;
}

export const handsHere = (): Hands => ({
  mouse: matchMedia("(any-pointer: fine)").matches,
  pad: !!navigator.getGamepads?.().some(pad => pad?.connected),
});

/** Whether a game that plays with `controls` can't be controlled here until a gamepad is connected. A mouse does what a finger does. */
export const needsPad = (controls: readonly string[], { mouse, pad }: Hands) =>
  !!controls.length && !pad && !controls.includes("touch") && !(mouse && controls.includes("keyboard_mouse"));
