// About and the Press kit (docs/mockups/player/public.html). Each sentence is true today: section 7 of the public
// pages spec says what each waits for.
import { ADULT_AGE } from "../../account-rules.ts";

const plays = "A person plays every game before it goes out.";
const ages = `Ruken is for people ${ADULT_AGE} and up.`;
const floorFifty = "Floor Fifty: racers bouncing up platforms over a city at dusk";

export const words = {
  /** Who looks at a game, said two ways as in ../makerpages/en.ts. check.ts picks. */
  looks: {
    person: "A person plays every game that gets in. No game goes out without that.",
    ai: "Our AI looks first and turns down only the obvious noes, such as a game that doesn't start or has ads. A person plays everything else.",
  },
  see: "See the games",
  join: "Join free",
  choose: "How we choose",
  floorFifty,
  about: {
    title: "About - Ruken",
    description: "Ruken is a place to find quick, fun games and play them right in your browser.",
    headline: "What is Ruken?",
    intro: `Ruken is a place to find quick, fun games and play them right in your browser. ${plays}`,
    anyone: "You don't have to be a gamer.",
    ages,
    short:
      "Short, good games for the bus, the couch or your break. Watch a few seconds first. Play the ones you like. Five minutes or an hour, and stop any time.",
    /** The sentence from `looks` comes before `getsIn`. */
    picky: "Why we're picky",
    getsIn: "Only the good ones go out. Getting in means something.",
    who: "Who makes the games",
    makers:
      "Makers do. They keep their games. Ruken is making eight games of its own too. When they're out, they're free forever, with no sign-in.",
    forMakers: "For makers",
    never: "What we never do",
    // Help says these four in the same words.
    nevers: [
      "Ruken has no ads.",
      "We don't sell your data.",
      "Nobody can pay to move a game up the feed.",
      "Every number we show, like plays and likes, comes from real people.",
    ],
    open: "Built in the open.",
    code: "Most of Ruken's code is on GitHub for anyone to read. The parts that pick what's in your feed and stop cheats stay private.",
    seeCode: "See the code on GitHub",
    github: "https://github.com/RukenApp/Ruken",
    close: "See for yourself.",
  },
  press: {
    title: "Press kit - Ruken",
    headline: "Press kit",
    intro: "Our name, colours and screens, ready to use.",
    short: "Ruken in one paragraph",
    copy: "Copy this",
    paragraph: `Ruken is a website for quick, fun games. You find a game and play it right in your browser, on a phone, tablet or computer. ${plays} ${ages} There are no ads. Ruken is free until launch. Ruken is making eight games of its own too. When they're out, they're free forever, with no sign-in.`,
    know: "Good to know",
    facts: {
      name: { label: "Name", text: "Ruken" },
      where: { label: "Where", text: "ruken.io" },
      since: "Open since",
      first: { label: "First game", text: "Floor Fifty" },
      age: { label: "Age", text: `${ADULT_AGE} and up` },
      getsIn: "How games get in",
      price: { label: "Price", text: "Free until launch" },
    },
    logo: "Logo",
    logos: {
      white: { get: "White logo", alt: "Ruken in white" },
      green: { get: "Green logo", alt: "Ruken in green" },
      icon: { get: "Icon", alt: "The Ruken icon" },
    },
    colours: "Colours",
    /** By their names in src/lib/ui/tokens.css, which has their codes. */
    named: {
      felt: "Deep Slate Green",
      "felt-raised": "Dusky Green",
      pay: "Blue",
      "pay-light": "Pale King's Blue",
      sage: "Glaucous Green",
      chalk: "White",
    },
    screens: "Screens",
    taken: (day: string) => `Taken on ruken.io on ${day}`,
    /** Each picture, by its name in src/features/pages/company/screens.ts. Pressing the line downloads it. */
    shots: {
      "home-computer": {
        line: "The front page, on a computer",
        alt: "The front page on a computer, with Floor Fifty as our pick",
      },
      "feed-computer": { line: "The feed, on a computer", alt: "The feed on a computer, showing Floor Fifty" },
      "game-computer": { line: "A game's page, on a computer", alt: "Floor Fifty's page on a computer" },
      "maker-computer": { line: "A maker's page, on a computer", alt: "The page of Floor Fifty's maker on a computer" },
      "home-phone": {
        line: "The front page, on a phone",
        alt: "The front page on a phone, with Floor Fifty as our pick",
      },
      "feed-phone": { line: "The feed, on a phone", alt: "The feed on a phone, showing Floor Fifty" },
      "game-phone": { line: "A game's page, on a phone", alt: "Floor Fifty's page on a phone" },
      "maker-phone": { line: "A maker's page, on a phone", alt: "The page of Floor Fifty's maker on a phone" },
    },
  },
  licenses: {
    title: "Licenses - Ruken",
    description: "The code, fonts and icons other people made that Ruken is built with, and their licenses.",
    headline: "Made with other people's work",
    intro:
      "Ruken is built with code, fonts and icons that other people share. Thank you to all of them. Here are their names and their licenses.",
    site: {
      title: "On the website",
      text: "What your browser downloads when you open Ruken.",
      way: "Read the website's list",
    },
    computer: {
      title: "In the computer app",
      text: "What is inside Ruken for Windows, Mac and Linux.",
      way: "Read the computer app's list",
    },
    phone: {
      title: "In the Android app",
      text: "What is inside Ruken for Android phones.",
      way: "Read the Android app's list",
    },
    code: {
      title: "Ruken's own code",
      text: "Most of it is on GitHub for anyone to read. The license there says what you can do with it.",
      way: "See the code on GitHub",
    },
    names: {
      title: "Names and logos",
      text: "Other companies' names and logos on Ruken belong to them. Seeing one here doesn't mean they work with us.",
    },
  },
} as const;
