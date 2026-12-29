// Runs before each page's own code, in the window's own page and never in a frame, so a game has none of this.
// Ruken's pages learn from `rukenApp` that they are in the computer app, and leave what they ask for in a list that the app collects.
(() => {
  const app = __APP__;
  const mine = location.origin === app.site, own = /^tauri:$|^http:$/.test(location.protocol) && /^(?:tauri\.)?localhost$/.test(location.hostname) && !location.port;
  let asks = [];
  const ask = one => { if (asks.length < 20) asks.push(one); };

  // The keys a browser has. Without Back, a person could not leave the age check's pages. A Mac has them in its menu.
  if (app.system !== "mac") addEventListener("keydown", event => {
    const key = (event.ctrlKey ? "Ctrl+" : "") + (event.altKey ? "Alt+" : "") + (event.shiftKey ? "Shift+" : "") + event.key;
    const does = { "Alt+ArrowLeft": () => history.back(), F5: () => location.reload(), "Ctrl+r": () => location.reload(), F11: () => ask({ kind: "full" }) }[key];
    if (!does || event.defaultPrevented) return;
    event.preventDefault();
    if (!event.repeat) does();
  });
  if (!mine && !own) return;

  const rukenApp = {
    kind: "computer",
    version: app.version,
    system: app.system,
    /** Shows a notice of the computer's own, unless Ruken's window is the one in use. */
    notify: ({ title, body = "" }) => ask({ kind: "notify", title: String(title), body: String(body) }),
  };
  if (own) Object.assign(rukenApp, { site: app.site, hasWifi: app.hasWifi, wifi: () => ask({ kind: "wifi" }) });
  Object.defineProperty(window, "rukenApp", { value: Object.freeze(rukenApp) });
  Object.defineProperty(window, "__rukenTake", { value: () => {
    const taken = asks;
    asks = [];
    return { address: location.href, ruken: mine && !!document.querySelector('link[rel="manifest"][href="/site.webmanifest"]'), asks: taken };
  } });

  // Ruken opens an empty window first and gives it its address later (src/features/feed/ways.ts). Here that address goes to the
  // person's own browser when it comes.
  if (mine) {
    const open = window.open.bind(window);
    window.open = (address = "", ...rest) => {
      if (address && address !== "about:blank") return open(address, ...rest);
      const go = to => ask({ kind: "open", address: new URL(to, location.href).href });
      return { opener: null, closed: false, close() {}, focus() {}, location: { replace: go, assign: go } };
    };
  }
})();
