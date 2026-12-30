// Try again asks the website once, through the window's own network, so a computer behind a proxy is asked the right way. An answer of any
// kind takes the person back to the page they were on.
const WAIT = 8_000;
const app = window.rukenApp;
/** A language and the letters it is written in, as src/lib/words/languages.ts matches them. */
const written = tag => {
  try {
    const { language, script } = new Intl.Locale(tag).maximize();
    return language + "-" + script;
  } catch {
    // A Linux computer can name one that isn't a language to a browser, such as `sr-RS@latin`.
    return null;
  }
};
const have = Object.keys(window.WORDS);
const language =
  navigator.languages
    .map(tag => have.find(one => one === tag) ?? have.find(one => written(one) === written(tag)))
    .find(Boolean) ?? "en";
const words = window.WORDS[language];
const again = document.querySelector("#again"),
  wifi = document.querySelector("#wifi"),
  still = document.querySelector(".still"),
  does = document.querySelector("#does");

document.documentElement.lang = language;
for (const spot of document.querySelectorAll("[data-word]")) spot.textContent = words[spot.dataset.word];

function show(state) {
  document.body.dataset.state = state;
  does.textContent = state === "trying" ? words.trying : words.again;
  still.textContent = state === "still" ? words.still : "";
}

/** The page they were on, if it is Ruken's. Anything else goes to the feed. */
function back() {
  const last = new URLSearchParams(location.search).get("last") ?? "";
  return URL.canParse(last) && new URL(last).origin === app.site ? last : app.site + "/feed";
}

let trying = false;
async function retry(quiet = false) {
  if (trying) return;
  trying = true;
  if (!quiet) show("trying");
  try {
    await fetch(app.site + "/healthz", {
      mode: "no-cors",
      cache: "no-store",
      credentials: "omit",
      signal: AbortSignal.timeout(WAIT),
    });
    location.replace(back());
  } catch {
    if (!quiet) show("still");
  } finally {
    trying = false;
  }
}

again.addEventListener("click", () => void retry());
wifi.hidden = !app.hasWifi;
wifi.addEventListener("click", () => app.wifi());
window.addEventListener("online", () => void retry(true));
show("off");
again.focus();
// A connection may be back already, or the page was only slow.
void retry(true);

// A gamepad: the cross moves, the bottom button chooses.
let held = "";
function pad() {
  const one = navigator.getGamepads?.().find(Boolean);
  const down = at => one?.buttons[at]?.pressed;
  const now = down(0) ? "choose" : down(12) || down(13) || Math.abs(one?.axes[1] ?? 0) > 0.6 ? "move" : "";
  if (now && now !== held) {
    if (now === "choose") (document.activeElement === wifi ? wifi : again).click();
    else (document.activeElement === again && !wifi.hidden ? wifi : again).focus({ focusVisible: true });
  }
  held = now;
  requestAnimationFrame(pad);
}
pad();
