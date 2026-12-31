// SPDX-License-Identifier: MIT. Copyright (c) 2026 Ruken. https://github.com/RukenApp/Ruken/blob/main/packages/ruken/LICENSE
// The Ruken kit. Its script line goes before the game's own script, and every call is written
// `window.ruken?.earn("coin-keeper")`, so a game still runs when this file can't load.
// It talks only to the page that holds the game. Opened outside Ruken, every call does nothing.
(() => {
  const inside = window.parent !== window;
  const calls = {}; // the game's own functions, by what they hear about
  const now = { pause: false, mute: false, buycard: false }; // what Ruken last said; `owned` once it has
  let waiting = []; // what the game said before Ruken first answered, then null
  let toldSound; // what the last ready said about sound

  const post = message => window.parent.postMessage({ ruken: 1, ...message }, "*");

  function send(message) {
    const isStat = message.type === "ruken:stat";
    // Ruken reads nothing else, and a value that can't be posted would throw.
    if (!inside || typeof message.code !== "string" || (isStat && typeof message.value !== "number")) return;
    if (!waiting) return post(message);
    // A stat sent on every frame waits once, as its latest value.
    const same = waiting.findIndex(kept => isStat && kept.type === message.type && kept.code === message.code);
    if (same >= 0) waiting[same] = message;
    // Ruken takes 20 stats a second and 20 of the rest, and up to two of the rest are ours.
    else if (waiting.filter(kept => (kept.type === "ruken:stat") === isStat).length < (isStat ? 20 : 18))
      waiting.push(message);
  }

  function ready() {
    toldSound = !!calls.mute;
    post({ type: "ruken:ready", sound: toldSound });
  }

  // The game gets its own copy of a list, so nothing it does to one changes what it owns.
  const hear = name => calls[name]?.(Array.isArray(now[name]) ? [...now[name]] : now[name]);

  function change(name, value) {
    if (JSON.stringify(now[name]) === JSON.stringify(value)) return;
    now[name] = value;
    hear(name);
  }

  // A function handed over late hears at once what it missed.
  const on = name => call => {
    calls[name] = call;
    if (now[name]) hear(name);
    if (name === "mute" && toldSound === false) ready();
  };

  window.ruken = {
    earn: code => send({ type: "ruken:achievement", code }),
    stat: (code, value) => send({ type: "ruken:stat", code, value }),
    event: code => send({ type: "ruken:event", code }),
    buy: code => send({ type: "ruken:buy", code }),
    owns: code => !!now.owned?.includes(code),
    onowned: on("owned"),
    onbuycard: on("buycard"),
    onpause: on("pause"),
    onmute: on("mute"),
    onrestart: on("restart"),
  };
  if (!inside) return;

  window.addEventListener("message", ({ source, data }) => {
    if (source !== window.parent || data?.ruken !== 1) return;
    const kept = waiting ?? [];
    waiting = null;
    kept.forEach(post);
    switch (data.type) {
      case "ruken:owned":
        change("owned", data.codes);
        break;
      case "ruken:buy-card":
        change("buycard", data.open);
        break;
      // The card over a paused game needs the mouse.
      case "ruken:pause":
        document.exitPointerLock?.();
        change("pause", true);
        break;
      case "ruken:resume":
        change("pause", false);
        break;
      case "ruken:mute":
        change("mute", data.muted);
        break;
      case "ruken:restart":
        calls.restart?.();
        break;
    }
  });
  if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", ready);
  else ready();
})();
