// Runs before each page's own code. Windows also runs it in frames, where it ends at once, so a game has none of this.
// Ruken's pages learn from `rukenApp` that they are in the computer app, and leave what they ask for in a list that the app collects.
(() => {
  "use strict";
  if (window !== top) return;
  const app = __APP__;
  const mine = location.origin === app.site,
    own = /^(?:tauri:\/\/localhost|http:\/\/tauri\.localhost)$/.test(location.protocol + "//" + location.host);
  // Another site's page ends here, before any code of its own. The app opens it in the person's own browser and takes the window back.
  // Without this it could start for a slow page of Ruken's at once, and hold a window that shows no address.
  const known =
    location.protocol === "https:" &&
    app.thereAndBack.some(name => location.hostname === name || location.hostname.endsWith("." + name));
  if (!mine && !own && !known && location.protocol !== "about:") return stop();

  let asks = [];
  const ask = one => {
    if (asks.length < 20) asks.push(one);
  };

  // The keys a browser has. Without Back, a person could not leave the age check's pages. A Mac has them in its menu.
  if (app.system !== "mac")
    addEventListener("keydown", event => {
      const key =
        (event.ctrlKey ? "Ctrl+" : "") + (event.altKey ? "Alt+" : "") + (event.shiftKey ? "Shift+" : "") + event.key;
      const does = {
        "Alt+ArrowLeft": () => history.back(),
        F5: () => location.reload(),
        "Ctrl+r": () => location.reload(),
        ...((mine || own) && { F11: () => ask({ kind: "full" }) }),
      }[key];
      if (!does || event.defaultPrevented) return;
      event.preventDefault();
      if (!event.repeat) does();
    });
  if (!mine && !own) return;

  // A Mac's page runs under its window's own buttons. The size is there before anything is drawn, so nothing jumps. The app changes it for
  // full screen (bar.rs), and what it said first stands.
  const makeRoom = () => {
    const root = document.documentElement;
    if (root && !root.style.getPropertyValue("--window-top")) root.style.setProperty("--window-top", app.bar + "px");
    return !!root;
  };
  if (app.bar && !makeRoom())
    new MutationObserver((_, watch) => {
      if (makeRoom()) watch.disconnect();
    }).observe(document, { childList: true });

  const rukenApp = {
    kind: "computer",
    version: app.version,
    system: app.system,
    /** Shows a notice of the computer's own, unless Ruken's window is the one in use. */
    notify: ({ title, body = "" }) => ask({ kind: "notify", title: String(title), body: String(body) }),
  };
  if (own) Object.assign(rukenApp, { site: app.site, hasWifi: app.hasWifi, wifi: () => ask({ kind: "wifi" }) });
  Object.defineProperty(window, "rukenApp", { value: Object.freeze(rukenApp) });
  Object.defineProperty(window, "__rukenTake", {
    value: () => {
      const taken = asks;
      asks = [];
      // The key says that this script answers, and not a page that made its own `__rukenTake`. It never leaves here any other way.
      return {
        key: app.key,
        address: location.href,
        ruken: mine && !!document.querySelector('link[rel="manifest"][href="/site.webmanifest"]'),
        asks: taken,
      };
    },
  });

  // Ruken opens an empty window first and gives it its address later (src/features/feed/ways.ts). Here that address goes to the
  // person's own browser when it comes.
  if (mine) {
    // The notice plugin asks for a permission on every page and is refused. That isn't a fault of the site's, so its fault reports don't get it.
    addEventListener("unhandledrejection", event => {
      if (!/^notification\.is_permission_granted not allowed/.test(String(event.reason))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    });

    // A call, a text and a mail go outside without the window ever leaving its page. So does a link to GitHub. One
    // that goes through a page of Ruken's first is sent out by the app, but for /make/github (`may_stay` in site.rs).
    addEventListener(
      "click",
      event => {
        const link = event.target instanceof Element && event.target.closest("a[href]");
        if (!link || (!/^(?:tel|sms|mailto):$/.test(link.protocol) && link.origin !== "https://github.com")) return;
        event.preventDefault();
        ask({ kind: "open", address: link.href });
      },
      true,
    );

    const open = window.open.bind(window);
    window.open = (address = "", ...rest) => {
      if (address && address !== "about:blank") return open(address, ...rest);
      const go = to => ask({ kind: "open", address: new URL(to, location.href).href });
      return { opener: null, closed: false, close() {}, focus() {}, location: { replace: go, assign: go } };
    };
  }

  // A page that fills a Mac's screen leaves it before it goes, or the window can stay empty (`bring_back` in bar.rs). A game's frame has a
  // `navigation` of its own, so where a game goes is never heard here.
  let going = false;
  window.navigation?.addEventListener("navigate", event => {
    const { destination, navigationType } = event;
    // The page goes even if it couldn't leave the screen, so its own second try is let through.
    if (going) return void (going = false);
    if (
      !document.fullscreenElement ||
      !event.cancelable ||
      destination.sameDocument ||
      event.downloadRequest != null ||
      event.formData ||
      navigationType === "traverse" ||
      navigationType === "reload"
    )
      return;
    event.preventDefault();
    Promise.race([document.exitFullscreen().catch(() => {}), new Promise(done => setTimeout(done, 2_000))]).then(() => {
      going = true;
      if (navigationType === "replace") location.replace(destination.url);
      else location.assign(destination.url);
    });
  });

  // A page, a game or a film that fills the screen itself, as Play's Full screen does, has no bar over it. The window doesn't hear of that.
  // Last, as an old Mac's web view can't do it.
  const filled = new CSSStyleSheet();
  filled.replaceSync(":root:is(:fullscreen, :has(:fullscreen)) { --window-top: 0px !important }");
  document.adoptedStyleSheets.push(filled);
})();
