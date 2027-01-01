// Every text and email Ruken words itself, but the maker news (notices). Each is said in the language of the person it goes to.
// A text starts "Ruken:", and an email drops that. In English each is plain GSM-7 (straight apostrophes only) and fits one text;
// a language that needs other letters gets two (src/features/accounts/text-words.ts). `site` is the site's address.
export const words = {
  locale: "en",
  /** Someone from the wait list who is let in. */
  letIn: {
    subject: "You're in",
    button: "Sign in",
    body: (site: string) => `Ruken: you're in. Sign in and start playing: ${site}/sign-in`,
  },
  /** Someone who just joined the wait list. It only ever goes by email. */
  onList: {
    subject: "You're on the Ruken wait list",
    button: "Watch the clips",
    body: (site: string) =>
      `You're on the wait list. We're letting people in a few at a time, and we'll email you when you're in. You can watch every clip while you wait: ${site}/feed`,
  },
  already: {
    subject: "You already have a Ruken account",
    button: "Sign in",
    body: (site: string) => `Ruken: you already have a Ruken account. Sign in, or reset your password: ${site}/sign-in`,
  },
  passwordChanged: {
    subject: "Your Ruken password changed",
    button: "Choose a new password",
    body: (site: string) =>
      `Ruken: your password was changed and we signed you out everywhere. Not you? Choose a new one: ${site}/forgot-password`,
  },
  deleting: {
    subject: "Your Ruken account will be deleted",
    button: "Keep my account",
    body: (site: string) =>
      `Ruken: your account will be deleted in 14 days. To keep it, or if it wasn't you, sign in before then: ${site}/sign-in`,
  },
  /** By email only, after a sign-in on a kind of device, or in a country, where they were not signed in. `where` is both. */
  newSignIn: {
    subject: "New sign-in to your Ruken",
    button: "Choose a new password",
    device: { phone: "Phone", tablet: "Tablet", computer: "Computer" },
    body: (site: string, where: string) =>
      `Ruken: new sign-in to your account (${where}). Not you? Choose a new password: ${site}/forgot-password`,
  },
  signInPaused: {
    subject: "Sign-in to Ruken is paused",
    button: "Choose a new password",
    body: (site: string) =>
      `Ruken: too many wrong passwords, so sign-in is paused for an hour. Not you? Choose a new password: ${site}/forgot-password`,
  },
  phoneChanged: {
    subject: "Your Ruken phone number changed",
    body: (site: string) => `Your Ruken phone number changed. If this wasn't you, visit ${site} for help.`,
  },
  emailChanged: {
    subject: "Your Ruken email changed",
    body: (site: string) => `Your Ruken email changed. If this wasn't you, visit ${site} for help.`,
  },
  /** `name` is the teen's first name as they typed it. */
  parent: {
    button: "Answer",
    subject: (name: string) => `${name} asked you about Ruken`,
    body: (name: string, link: string) =>
      `Your teen ${name} asked for a Ruken feed that learns what they like. Say yes or no: ${link}`,
  },
  /** The code by email. By text it is in Twilio's own words. */
  code: {
    subject: "Your Ruken code",
    body: (code: string) =>
      `Your Ruken code is ${code}. It shows us it's you, and it works for 10 minutes. Don't give it to anyone. If you didn't ask for it, you don't have to do anything.`,
  },
  /** The notices someone asks for under "Texts we send" (site.html#texts). STOP is what Twilio listens for, in every language. */
  texts: {
    playtest: (game: string, link: string) => `Ruken: You're in the ${game} playtest. ${link} Reply STOP to stop.`,
    extra: (maker: string, extra: string, game: string, link: string) =>
      `Ruken: ${maker} added ${extra} to ${game}. ${link} Reply STOP to stop.`,
    wishlist: (game: string, link: string) => `Ruken: ${game} from your wishlist is out. ${link} Reply STOP to stop.`,
    answer: (link: string) => `Ruken: A person at Ruken answered you. ${link} Reply STOP to stop.`,
  },
};
