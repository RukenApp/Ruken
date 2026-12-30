import type { CapacitorConfig } from "@capacitor/cli";

// RUKEN_SITE opens another copy of the site, for the app's own tests. What people get is built without it.
export default {
  appId: "io.ruken.app",
  appName: "Ruken",
  webDir: "www",
  // Behind the page while it loads: --felt in src/lib/ui/tokens.css.
  backgroundColor: "#112f2c",
  // The app is the live site in its own window, so its screens are the ones already tested. No `allowNavigation` and no
  // `errorPath`: the first would hand the native parts to another site, the second would call a missing page "no connection".
  server: { url: process.env.RUKEN_SITE ?? "https://ruken.io", appStartPath: "/feed" },
  // Light signs, on Ruken's dark green and on a page behind them. TopBar.java keeps pages clear of the rest.
  plugins: { SystemBars: { style: "DARK", insetsHandling: "disable" } },
  // Nothing about a person goes to the phone's own log.
  loggingBehavior: "none",
} satisfies CapacitorConfig;
