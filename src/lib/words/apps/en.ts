// Get the apps (site.html #apps), while the apps come from Ruken alone and no store. Apple, Microsoft and Google warn about such apps, so each
// device's steps say what it will ask. The names of buttons are the device's own, in its own language.
export const words = {
  title: "Get the apps - Ruken",
  description: "Get Ruken for your computer or your Android phone, or put it on your iPhone's Home Screen.",
  headline: "Get the apps",
  intro: "Ruken in a window of its own, without your browser around it. The games and your account are the same.",
  download: "Download",
  size: (megabytes: number, version: string) => `Version ${version}, ${megabytes} MB`,
  after: "What to do next",
  other: "For another device",
  inApp: { title: "You're in the app already.", line: "Open ruken.io in your browser to get it for another device." },
  notYet: "This one isn't ready yet. Ruken works in your browser, and nothing is missing there.",
  play: "Watch the feed",
  why: "Why does my device warn me?",
  whyLine:
    "Macs and PCs look for a certificate that costs money, and we haven't bought one yet. Android warns about any app that doesn't come from a store. Only get Ruken's apps here, on ruken.io.",
  update: "How do I get a new version?",
  updateLine:
    "The app shows what's on ruken.io, so most changes come by themselves. When the app itself changes, download it here again.",
  systems: {
    mac: {
      name: "Mac",
      own: "Ruken for this Mac",
      about: "For any Mac",
      steps: [
        { title: "Open the file", detail: "Drag Ruken into Applications, then open it from there." },
        { title: "Your Mac says it can't check Ruken", detail: "Press Done. Don't move it to the Trash." },
        {
          title: "Open System Settings, then Privacy & Security",
          detail:
            "Scroll down to Security and press Open Anyway. The button is there for about an hour after you tried.",
        },
        {
          title: "Your Mac asks once more",
          detail: "Say yes, and enter your Mac's password if it asks. After that, Ruken opens like any other app.",
        },
      ],
    },
    windows: {
      name: "Windows",
      own: "Ruken for this PC",
      about: "For Windows 10 and 11",
      steps: [
        { title: "Open the file", detail: "Windows may say it protected your PC. Press More info, then Run anyway." },
        { title: "Follow the steps", detail: "Ruken is in your Start menu when they're done." },
        {
          title: "No Run anyway?",
          detail:
            "Then Smart App Control is on, and it blocks new apps like ours. Leave it on, and use Ruken in your browser.",
        },
      ],
    },
    linux: {
      name: "Linux",
      own: "Ruken for Linux",
      about: "For Ubuntu 24.04, Debian 13 and newer, on an Intel or AMD computer",
      steps: [
        { title: "Open the file", detail: "Your computer's own app store opens it. Press Install." },
        { title: "Open Ruken", detail: "It's with your other apps." },
      ],
    },
    android: {
      name: "Android",
      own: "Ruken for this phone",
      about: "For Android 8 and newer",
      steps: [
        { title: "Open the file", detail: "Your phone may ask if you want to keep it. Say yes." },
        { title: "Your phone asks if your browser may install apps", detail: "Turn on Allow, then go back." },
        { title: "Tap Install", detail: "Ruken is with your other apps." },
        {
          title: "Did your phone block it?",
          detail: "Some Galaxy phones do. Leave that on, and use Ruken in your browser.",
        },
      ],
    },
    iphone: {
      name: "iPhone and iPad",
      own: "Ruken for iPhone and iPad",
      about: "There's no app to download yet, but Ruken can sit on your Home Screen like one.",
      steps: [
        { title: "Open ruken.io in Safari", detail: "Tap Share. If you don't see it, tap the … button first." },
        { title: "Tap Add to Home Screen", detail: "It's further down the list. Then tap Add." },
        { title: "Open Ruken from your Home Screen", detail: "You may need to sign in again there." },
      ],
    },
  },
} as const;
