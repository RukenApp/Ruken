// The No connection screen. The app opens it at `#to=<the page that didn't come>`, with `still` before it when Try again
// found nothing, `network` when the phone lets an app open its Wi-Fi settings (an iPhone doesn't), and `asks` when the app
// itself goes for the page again (Android, whose web view keeps the failed page as one to go back to).
let says;
const main = document.querySelector("main");
const again = document.querySelector("#again");
const network = document.querySelector("#network");

const all = JSON.parse(document.querySelector("#words").textContent);
/** A language and the letters it is written in, as src/lib/words/languages.ts matches them. */
const written = tag => {
  try {
    const { language, script } = new Intl.Locale(tag).maximize();
    return `${language}-${script}`;
  } catch {
    return null; // a phone may say one that isn't a language's proper name
  }
};
const have = Object.keys(all);
const language =
  navigator.languages
    .map(tag => have.find(one => one === tag) ?? have.find(one => written(one) === written(tag)))
    .find(Boolean) ?? "en";
const words = all[language];
document.documentElement.lang = language;
for (const spot of document.querySelectorAll("[data-word]")) spot.textContent = words[spot.dataset.word];

function show() {
  says = new URLSearchParams(location.hash.slice(1));
  const still = says.has("still");
  network.hidden = !says.has("network");
  main.dataset.state = still ? "still" : "off";
  document.querySelector(".still").hidden = !still;
  again.removeAttribute("aria-busy");
  again.querySelector("svg").toggleAttribute("hidden", false);
  again.querySelector(".spin").hidden = true;
  again.querySelector("[data-word]").textContent = words.again;
  again.focus({ focusVisible: false });
}
// An iPhone that failed again is still on this page, and only what follows the # changes.
addEventListener("hashchange", show);

/** In place of this screen, so Back never leads to it. Only ever to a page: an iPhone trusts this screen with its native parts. */
function goThere() {
  const to = says.get("to") ?? "";
  if (/^https?:\/\//i.test(to)) location.replace(to);
}

again.onclick = () => {
  if (main.dataset.state === "trying") return;
  main.dataset.state = "trying";
  again.setAttribute("aria-busy", "true");
  again.querySelector("svg").toggleAttribute("hidden", true);
  again.querySelector(".spin").hidden = false;
  again.querySelector("[data-word]").textContent = words.trying;
  if (says.has("asks")) location.href = "ruken-app://again";
  else goThere();
};
network.onclick = () => {
  location.href = "ruken-app://network-settings";
};
// Only now that the buttons work, as this says the screen is ready.
show();

// A gamepad: up and down move, the bottom button presses.
let held = "";
const buttons = [again, network];
function pad() {
  const [now] = navigator.getGamepads().filter(Boolean);
  const pressed = index => now?.buttons[index]?.pressed;
  const press = pressed(0)
    ? "go"
    : pressed(12) || now?.axes[1] < -0.5
      ? "up"
      : pressed(13) || now?.axes[1] > 0.5
        ? "down"
        : "";
  if (press && press !== held) {
    if (press === "go") document.activeElement?.click();
    else {
      const next = buttons[press === "down" ? 1 : 0];
      if (!next.hidden) next.focus({ focusVisible: true });
    }
  }
  held = press;
  requestAnimationFrame(pad);
}
addEventListener("gamepadconnected", () => pad(), { once: true });
