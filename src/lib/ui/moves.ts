// Whether Ruken moves: on, unless the device asks for less motion. The switch in Settings wins over both, and stays on this
// device. tokens.css turns every move off by `--moves`, so what a script moves asks the same place. app.html puts the kept
// choice on the page before it is drawn.
const key = "rk_motion";

export const moves = () => getComputedStyle(document.documentElement).getPropertyValue("--moves").trim() !== "0";

export function keepMoves(on: boolean) {
  const choice = on ? "on" : "off";
  document.documentElement.dataset.motion = choice;
  try {
    localStorage.setItem(key, choice);
  } catch {
    // Storage is blocked: the choice lasts until the page is loaded again.
  }
}
