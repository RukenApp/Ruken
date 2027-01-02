// Writing to Ruken without an account (/contact), and the pages that lead there: copying, and using Ruken with a disability. A private
// picture and copying ask for what US law lists, so a line there promises exactly what the law and Ruken do, in every language.
export const words = {
  locale: "en",
  title: "Contact Ruken",
  description:
    "Write to Ruken, with or without an account: a private picture, copying, your details, safety or anything else.",
  headline: "Contact Ruken",
  intro: "Pick what it's about. You don't need an account, and a person at Ruken reads every message.",
  email: "Or send us an email:",
  danger: "If someone is in danger right now, call your local emergency number first.",
  member: { title: "Have an account?", line: "Your answer comes to your inbox.", button: "Ask Ruken" },
  kinds: {
    "private-picture": {
      row: "A private picture of me",
      line: "A naked or sexual picture or video, put up without a yes. Real or made with AI.",
      title: "Get a private picture taken down",
      lines: [
        "Tell us about a naked or sexual picture or video that's on Ruken without the person's yes. It can be real or made with AI.",
        "We take it down within 48 hours of a real request, and any copies of it we can find.",
        "Don't send us the picture. Tell us where it is.",
      ],
      young:
        "Is the person in it under 18? Say so in your message. Take It Down, a free service, helps get such pictures off other sites too.",
      youngLink: "Go to Take It Down",
    },
    copying: {
      row: "Someone copied my work",
      line: "A game, art, music or words of yours, on Ruken without your yes.",
      title: "Tell us about copied work",
      lines: [
        "This is for the person who owns the work, or someone they let act for them. It's a legal notice, so we ask for what the law asks for.",
        "We may show it to the person who put it up.",
      ],
      read: "How we handle copied work",
    },
    "put-back": {
      row: "Mine was taken down by mistake",
      line: "We took something of yours down as copied, and it wasn't.",
      title: "Ask us to put it back",
      lines: [
        "This is for something we took down because someone said it was copied. It's a legal answer to their notice, so we send it to them, with your name and address.",
        "If they don't go to court, we put it back 10 to 14 business days after we get this.",
      ],
      read: "How we handle copied work",
    },
    privacy: {
      row: "My details",
      line: "See, fix or delete what Ruken keeps about you.",
      title: "Ask about your details",
      lines: [
        "Ask what we keep about you, get a copy, have it fixed or have it deleted. Tell us which.",
        "If you have an account, write its email below. We send a code there, and you send it back, so we know it's you.",
        "We don't send, change or delete anything until we know the account is yours.",
      ],
      read: "Read what we keep",
    },
    police: {
      row: "Police, courts and lawyers",
      line: "A legal request or a legal letter.",
      title: "Legal requests",
      lines: [
        "Tell us who you are, where you work, what you ask for and under which law. We'll tell you where to send the papers.",
        "If a life is in danger, say so first.",
      ],
      read: "Read what we keep",
    },
    access: {
      row: "Ruken is hard for me to use",
      line: "With a screen reader, a keyboard, your eyes, ears or hands.",
      title: "Tell us what's hard to use",
      lines: ["Tell us what you wanted to do, what got in the way, and what you use, like a screen reader."],
      read: "Using Ruken with a disability",
    },
    security: {
      row: "A security problem",
      line: "A way to get at someone's account or details.",
      title: "Report a security problem",
      lines: [
        "Tell us what you found and how to see it happen.",
        // The owner's own yes, word for word (2027-01-01). SECURITY.md says the same.
        "Use your own account. Don't look at, change or keep anyone else's details. Don't slow Ruken down or send it a flood of requests, and don't try to trick people. Give us time to fix it before you tell anyone else. This covers ruken.io, the apps, the command line tool, the kit for games and Ruken's public code, but not the games other people made.",
        "If you look for security problems in good faith and follow the rules here, we won't take legal action against you or ask the police to. You have our permission to look this way, and it doesn't break our Terms. If you break a rule by accident, stop and tell us, and the promise still holds. We can't promise this for anyone else, such as a game's maker or a company we use.",
      ],
    },
    other: {
      row: "Something else",
      line: "Press, work together, or anything that isn't here.",
      title: "Write to Ruken",
      lines: ["Tell us in your own words."],
    },
  },
  back: "All the ways to write to us",
  fields: {
    work: "What is yours?",
    where: "Where is it on Ruken?",
    words: "Your message",
    name: "Your full name",
    email: "Your email",
    address: "Your address",
    phone: "Your phone number",
  },
  hints: {
    work: "Say what it is, with a link to it if there is one.",
    where: "The page's address, like ruken.io/g/… or ruken.io/@…, and what to look for there.",
    words: "Anything that helps us.",
    signs: "Typing your name signs this.",
    email: "We answer you here.",
  },
  /** For the kinds where the message can be left empty. */
  more: "Anything else we should know?",
  /** `where` for the kinds that can go without it. */
  page: "Which page was it?",
  wrong: "What was the mistake?",
  swear: "Tick each one that's true",
  swears: {
    about_me: "I'm the person in it, or that person lets me ask for them.",
    no_yes: "I honestly believe it was put up without that person's yes.",
    not_allowed: "I honestly believe the owner, their agent and the law don't allow this use of the work.",
    truth: "This notice is right, and under penalty of perjury, I own the work or I may act for its owner.",
    mistake:
      "Under penalty of perjury, I honestly believe it was taken down by mistake, or because it was mixed up with something else.",
    court:
      "I agree to the federal court where I live, or any court where Ruken can be found if I live outside the US, and I'll take legal papers from the person who sent the notice, or from someone acting for them.",
  },
  keeps: "We use what you send only to deal with it.",
  keepsLink: "Read what we keep",
  send: "Send",
  missing: {
    empty: "This is empty.",
    email: "This doesn't look like an email.",
    tick: "Tick this if it's true. We need it.",
  },
  failed: "That didn't send. Try again.",
  limited: "A lot was sent from here today. Try again later.",
  done: {
    title: "We've got it",
    number: (number: string) => `Your number is ${number}.`,
    picture: "A person at Ruken looks at it, and a real one is down within 48 hours. We'll email you.",
    line: "A person at Ruken reads it and answers by email.",
    go: "Watch the feed",
  },
  mail: {
    subject: "Ruken got your message",
    came: (number: string) => `We've got your message. Its number is ${number}.`,
    picture:
      "A person looks at it, and a real private picture is down within 48 hours. We'll email you when we're done.",
    soon: "A person at Ruken reads it and answers you here. If you didn't write to us, you don't have to do anything.",
    answer: "Ruken answered your message",
    asks: "Ruken has a question about your message",
    back: (number: string) => `To answer, write to us at ruken.io/contact and say your number, ${number}.`,
    about: (number: string) => `This is about your message ${number}.`,
  },
  copyright: {
    title: "Copied work",
    description: "How to tell Ruken that your work was copied, and what happens then.",
    headline: "Copied work",
    intro:
      "What's on Ruken should belong to the person who put it there. If something of yours is here without your yes, we take it down.",
    parts: [
      {
        title: "If it's yours",
        text: "Send us a notice. It says what's yours, where it is on Ruken and how to reach you, and you sign it. When it has all of that, we take the thing down quickly and tell the person who put it up.",
      },
      {
        title: "If yours came down by mistake",
        text: "Send us an answer. We pass it to the person who sent the notice. If they don't go to court, we put it back 10 to 14 business days after we get your answer.",
      },
      {
        title: "If someone keeps copying",
        text: "We close the accounts of people who keep putting up what isn't theirs. First comes a warning, then a pause of 7 days, then 30 days, and then the account is closed for good. If it's bad enough, we close it at once.",
      },
      {
        title: "Tell the truth",
        text: "In the US, someone who knowingly sends a false notice or a false answer can have to pay for the harm it does.",
      },
    ],
    tell: "Tell us about copied work",
    back: "Ask us to put it back",
  },
  access: {
    title: "Using Ruken with a disability",
    description: "What works on Ruken with a screen reader, a keyboard or a controller, and what doesn't yet.",
    headline: "Using Ruken with a disability",
    intro:
      "Ruken should work for everyone. We build it to the web's shared rules for that, WCAG 2.2 AA, and check every screen against them by machine.",
    works: {
      title: "What works",
      lines: [
        "Every button works with a keyboard or a controller, and you can see which one you're on.",
        "Pages say what they are to a screen reader.",
        "Words can be made bigger in your browser.",
        "You can turn animations off in Settings. They're off by themselves if your device asks for less motion.",
      ],
    },
    not: {
      title: "What doesn't yet",
      lines: [
        "Clips have no captions.",
        "Makers build the games, so some can't be played with a screen reader or one hand.",
        "People who use a screen reader every day haven't tested all of Ruken.",
      ],
    },
    tell: "Tell us what's hard to use",
  },
} as const;
