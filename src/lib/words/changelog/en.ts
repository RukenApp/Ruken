// The changelog (/changelog): what changed on ruken.io, for people who use it. A line goes in once its change is live, and names nothing that is
// hidden (src/lib/hidden.ts). Its day and kind are in src/features/pages/changelog/changes.ts.
export const words = {
  title: "Changelog",
  intro: "What's new on Ruken, newest first.",
  /** The button that leads to where longer posts go. */
  newsletter: "Ruken's newsletter on Substack",
  kinds: { new: "New", changed: "Changed", fixed: "Fixed" },
  /** What the link under a change says, where it has one. */
  ways: { contact: "Write to us", studio: "Read the maker guide", rules: "Read the house rules" },
  changes: {
    wishlist: {
      title: "Wishlist a game before it's out",
      line: "Tap Wishlist on a game that isn't out yet, and we tell you when it comes out.",
    },
    early: {
      title: "Play a game before everyone else",
      line: "Some makers let people playtest a game early. Ask on the game's page, and we tell you if they pick you.",
    },
    release: {
      title: "Pick the day your game comes out",
      line: "Makers can choose a release day. Once we've let the game in, it comes out by itself on that day.",
    },
    useas: {
      title: "Use Ruken as your studio",
      line: "Follow, like and save as your studio, and read its inbox. Its Owners and the people who can edit can do this.",
    },
    gamepads: {
      title: "Know when a game needs a gamepad",
      line: "The game's page says so before you press Play. The game starts by itself once yours is connected.",
    },
    loading: {
      title: "Big games get time to load",
      line: "A big game that is still loading now says so, and Ruken waits for it.",
    },
    typing: {
      title: "Search forgives typing slips",
      line: "Get a letter or two wrong, and Search still finds the game.",
    },
    search: {
      title: "Games on Search before you type",
      line: "Go on with a game you played, see what's new, or pick a kind of game.",
    },
    followed: {
      title: "An email when a maker you follow has a new game",
      line: "You can turn these emails off in Settings.",
    },
    preview: {
      title: "See your page before you save it",
      line: "It shows your colors while you pick them, and a maker's banner too.",
    },
    taps: { title: "Tap a clip twice to like it", line: "On a phone or tablet, two quick taps do it." },
    signins: {
      title: "An email about new sign-ins",
      line: "If someone signs in to your account on a new kind of device or in a new country, we email you. The email has a way to choose a new password.",
    },
    rules: { title: "The house rules", line: "Read what's allowed on Ruken, and what happens if you break a rule." },
    terms: { title: "New Terms and Privacy", line: "You can read both in all eight languages." },
    contact: {
      title: "A new Contact page",
      line: "Ask a question or tell us about a problem. You don't need an account.",
    },
    adults: {
      title: "Ruken is 18+ for now",
      line: "You must be 18 or older to make an account. If you're younger and already have one, it's locked until you turn 18. Nothing on it is deleted.",
    },
    command: {
      title: "Use Ruken from a terminal",
      line: "Search, save games and look after your own games by typing. Start with npx @ruken/cli.",
    },
    iphone: {
      title: "Clips stay on the screen on iPhones",
      line: "The feed no longer turns black as you leave it. When you come back, the clip goes on from where it was.",
    },
    japan: { title: "Sign-up is open in Japan", line: "You need an email, and you must be 18 or older." },
    beta: {
      title: "The private beta is open",
      line: "Join with an invite, or join the wait list and we'll email you when you're in. Anyone can look around.",
    },
    animations: {
      title: "Pages move, and buttons answer",
      line: "Small animations show where you're going. You can turn them off in Settings.",
    },
    languages: {
      title: "Ruken speaks eight languages",
      line: "Read Ruken in English, Spanish, Brazilian Portuguese, Japanese, Korean, Simplified Chinese, French or Russian.",
    },
    editions: {
      title: "Games with more than one version",
      line: "Makers can offer more than one version of a game. You pick one when you press Play.",
    },
    teams: {
      title: "Make games as a team",
      line: "Start a studio, ask people to join it, and pick what each of them may do.",
    },
    zip: {
      title: "Send your game as a .zip",
      line: "A game's files can come from your computer as well as from GitHub. You can also go back to an older version.",
    },
    trylink: {
      title: "Try your game by a link",
      line: "Get a link that opens your game on any phone or computer before you send it in. It works for 7 days.",
    },
    numbers: {
      title: "More numbers for makers",
      line: "See what brings players to your game, and how each clip does.",
    },
    oceania: {
      title: "Sign-up is open in Australia and New Zealand",
      line: "You need an email, and you must be 18 or older.",
    },
    email: { title: "Join with an email", line: "You no longer need a phone number to join Ruken." },
    faster: { title: "Faster pages", line: "Ruken now runs close to its database, so pages open sooner." },
    page: {
      title: "Your own page",
      line: "Everyone on Ruken has a page with their name and one line about them. You can take yours down any time.",
    },
    open: {
      title: "Ruken is open",
      line: "Quick, fun games in your browser, and a person plays every one before it goes out. The first is Floor Fifty.",
    },
    studio: {
      title: "Send your game in from Studio",
      line: "Add your game step by step, try it, then send it for a check.",
    },
  },
} as const;
