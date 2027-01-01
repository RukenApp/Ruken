/** What signing in with an email adds to the words for a phone. Only the sheets that ask for one load it. */
export const words = {
  wrong: "That email doesn't look right. Check it and try again.",
  way: "Phone or email",
  ways: { phone: "Phone", email: "Email" },
  live: "Where you live",
  changeCountry: "Change country",
  noTexts: (country: string) => `We can't text ${country} yet.`,
  emailOnly: "Email only",
  texts: "Texts often don't arrive in China.",
  useEmail: "Use email",
  byPhone: "I joined with a phone number",
  phoneWrong:
    "That password doesn't match. Try again. Forgot it? We can't text codes for now, so use the email you added.",
  /** The getting-in cards for someone who picked Email. What isn't here reads the same. */
  gettingIn: {
    title: { code: "Type the code we emailed you", parentsent: "We emailed your parent" },
    phoneHint: "Your email",
    text: "Email me the code",
    texting: "Emailing you",
    hint: (age: number) => `We'll email you a code. You need to be ${age} or older.`,
    sent: (email: string) => `We sent 6 numbers to ${email}. Not there? Look in your spam or junk.`,
    /** After "Forgot your password?". Nothing goes to an email that no account uses, and the card can't say so to a stranger. */
    sentIf: (email: string) =>
      `If a Ruken account uses ${email}, we sent it 6 numbers. Not there? Look in your spam or junk, or try another email.`,
    resentIf: "If an account uses it, we sent a new code. Use the newest email.",
    taken: "This email already has an account.",
    nophone: "No account uses this email yet. Check it, or make an account.",
    locked: "Too many wrong tries. To keep your account safe, we'll email you a code and you pick a new password.",
    guessed: "Check where you live. Fix it if it's wrong.",
    parentPhone: "Your parent's email",
    own: "That's your own email. Type your parent's email.",
    parentFailed: "We couldn't email that address. Check it and try again.",
    parent: "Email my parent",
    parentTexting: "Emailing your parent",
    wait: (email: string) => `We'll send one email to ${email} when Ruken opens in your country.`,
  },
  /** The same, for a code that was emailed. */
  code: {
    label: "The code from the email",
    wrong: "That code doesn't match. Check the email and try again.",
    resent: "We sent a new code. Use the newest email.",
    changeNumber: "Change email",
  },
  settings: {
    why: "So nobody else can add an email.",
    whyNow: "Ruken signs you in with your email from now on. Type your password, then add your email.",
    whyChange: "So nobody else can change your email.",
    none: "Add your email, then sign in with it.",
    now: (email: string) => `Your email is ${email} right now. Type the new one.`,
    field: "Your email",
    check: "We email a code to check it's yours.",
    used: "Someone already uses this email on Ruken. Type a different one.",
    added: "Email added",
    changed: "Email changed",
    changedLine: (email: string) =>
      `From now on, sign in with ${email}. We also emailed your old one to say it changed.`,
    forgot: (email: string) => `We'll email a code to ${email}. Then you pick a new password.`,
    sent: (email: string) => `We sent 6 numbers to ${email}. Not there? Look in your spam or junk.`,
    noPhone: "Add your phone number, then sign in with your phone or your email.",
    whyNoPhone: "So nobody else can add a phone number.",
    addedPhone: "Phone number added",
    addedLine: {
      phone: (email: string) => `You can now sign in with ${email}.`,
      email: (phone: string) => `You can now sign in with your email or ${phone}.`,
    },
  },
};
