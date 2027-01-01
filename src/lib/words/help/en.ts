import { words as maker } from "../maker/en.ts";
import { words as joining } from "../joining/en.ts";

const clips = [maker.studio.play, maker.media.clipsFull, maker.media.types, maker.media.videoSize, maker.media.rules];
const code = "Ruken never asks for your code. Don't share it with anyone.";
const signIn = { label: "Sign in", href: "/sign-in" };
const studio = { label: "Open Studio", href: "/make" };
const settings = { label: "Open Settings", href: "/settings" };
const first = "Ruken is where people find web games and play them. Here's how to put yours there.";
const record = "Play your game while your phone or computer records.";

export const words = {
  locale: "en",
  privacy: "Read what we keep about you",
  title: "How can we help?",
  search: "Search help",
  often: "People often ask",
  none: "Nothing found for that",
  reset: "Back to topics",
  more: "More about this",
  topics: {
    "signing-in": "Signing in",
    playing: "Playing games",
    buying: "Buying and membership",
    making: "Making games",
    safety: "Staying safe",
  },
  pay: "See how makers are paid",
  home: "Go to Help",
  missing: "We couldn't find that answer",
  moved: "It may have moved. Search Help or pick a topic.",
  /** Only where the help chat is open. */
  ask: {
    title: "Still stuck?",
    line: "Ask Ruken. Our helper answers first, and a person takes over if you need one.",
    button: "Ask Ruken",
  },
  changed: (day: string) => "Last updated " + day,
  answers: {
    acode: {
      title: "I didn't get my code",
      lines: ["Check the email is right.", "If we emailed it, look in your spam or junk.", "Tap Send it again."],
      note: code,
      action: signIn,
    },
    aforgot: {
      title: "I forgot my password",
      lines: [
        "On Sign in, tap Forgot your password?",
        "Type your email, and we send you a code.",
        "Type the code, then pick a new password.",
      ],
      note: code,
      action: signIn,
    },
    atries: {
      title: "It says too many tries",
      lines: ["Wait a little, then try again.", "Check the email is right before you send a code."],
      note: "This keeps your account safe from people guessing.",
      action: signIn,
    },
    anewnum: {
      title: "I have a new phone number",
      lines: [
        "Use a phone or computer where you're still signed in.",
        "Open Settings, then Phone number.",
        "Type your password, then your new number and the code we text to it.",
      ],
      note: "We also text your old number to say it changed.",
      action: settings,
    },
    anemail: {
      title: "Sign in with my email",
      lines: [
        "Open Settings, then Email.",
        "Type your password, then your email and the code we send to it.",
        "From then on, sign in with your email.",
      ],
      note: "Joined with a phone number? On Sign in, tap I joined with a phone number first. Then add your email.",
      action: settings,
    },
    "account-paused": {
      title: "My account is paused",
      lines: [
        "You can't use your account for now. Open Ruken to see why, and the day it ends.",
        "It opens again by itself on that day. You don't have to do anything.",
        "What you made stays where it is.",
        "Think we got it wrong? Press Ask us to look again.",
      ],
    },
    "get-into-ruken": {
      title: "How do I get into Ruken?",
      lines: [
        "Ruken is in private beta, so you need an invite to make an account.",
        "Press Join the wait list and leave your details. We send you an invite when it's your turn.",
        "Got an invite? Open its link and sign up there.",
        "You can watch the clips in the feed while you wait.",
      ],
      action: { href: "/sign-up", label: "Join the wait list" },
    },
    "report-something": {
      title: "How do I report something?",
      lines: [
        "For a game: open its page and choose Report this game. While you play, open the menu and choose Report a problem.",
        "For a page: open it, press More, then Report this page.",
        "Pick what's wrong, then press Send report.",
        "We never tell anyone who made a report.",
        "No account? You can still write to us, with the button below.",
      ],
      note: "If someone is in danger right now, call your local emergency number first.",
      action: { href: "/contact", label: "Contact Ruken" },
    },
    "block-someone": {
      title: "How do I block or mute someone?",
      lines: [
        "Open their page and press More.",
        "Press Block, or Mute if you only want to see less of them. They aren't told.",
        "To undo it, open Settings, then People.",
      ],
    },
    "got-a-warning": {
      title: "I got a warning",
      lines: [
        "A warning means something you put up broke the house rules. Our notice says what and why.",
        "Nothing is paused yet. The next time, your account is paused for 7 days, then for 30. After that, it can be closed for good.",
        "Each one stops counting after a year.",
        "Think we got it wrong? Press Ask us to look again on the notice. You can do that once.",
      ],
      action: { href: "/rules", label: "Read the house rules" },
    },
    "delete-my-account": {
      title: "How do I delete my account?",
      lines: [
        "Open Settings and choose Delete my account.",
        "You have 14 days to change your mind. Sign in again before then to keep it.",
        "After that, your account is gone for good, and we can't bring it back.",
      ],
      action: settings,
    },
    astart: {
      title: "A game won't start",
      lines: ["Check your Wi-Fi or data.", "Tap Try again.", "If it still won't start, tap Tell the maker about it."],
      action: { href: "/feed", label: "Go to the feed" },
    },
    "not-out-yet": {
      title: "How do I play a game that isn't out yet?",
      lines: [
        "Its page says when it comes out. Tap Wishlist, and we tell you when it does.",
        "Some makers let people try a game early. If you see Ask to playtest, tap it. If they pick you, we tell you, and you play before everyone else.",
        "Everything you wishlisted or asked for is in your Game library, on You.",
      ],
    },
    apad: {
      title: "How do I use a gamepad?",
      lines: [
        "Connect it to your phone, tablet or computer.",
        "Press any button. A ring shows what you'll pick.",
        "Press the small gamepad button to see what each button does.",
      ],
    },
    "what-does-ruken-cost": {
      title: "What does Ruken cost?",
      lines: [joining.beta, joining.price],
      action: { href: "/join", label: joining.title },
    },
    mblack: {
      title: "My game shows a black screen",
      lines: [
        "Open Studio, then your game. Under Try it first, tap Play it.",
        "Check index.html sits at the top of the folder you chose.",
        "Check the file names in index.html. Take the slash off the start of a name like /game.js.",
      ],
      action: studio,
    },
    msent: {
      title: "Why was my game sent back?",
      lines: [
        "Open Studio, then your game. The note says what to fix.",
        "Fix what's marked in red.",
        "Come back to your game and tap Send it again.",
      ],
      action: studio,
    },
    "why-we-check-games": {
      title: maker.rooms.whyCheck,
      lines: [
        "A person plays every game before it goes out. We want players to get the game they saw on its page.",
        "We check that it starts, it's a game, it matches its page and there's nothing the terms forbid.",
        "For a new game, look in Studio for the next decision day. " + maker.checks.decisions,
        "Open your game in Studio to see how it went. If it's accepted, it can go live. If we send it back, we say why so you can fix it and send it again.",
      ],
      action: studio,
    },
    // Only where somebody can be paid (src/features/pages/help/articles.ts).
    mpaid: {
      title: "When do I get paid?",
      lines: [
        "Once a month, from the 15th, for the month before. If banks are closed that day, we pay from the next day they're open.",
        "Add a bank or a USDC wallet before the 10th, in Studio, under Money. The first time, there's an ID check and a tax form too.",
        "We pay once you're owed $25. Until then, your money waits and adds up.",
        "Your statement shows where the money came from, line by line.",
      ],
      note: "We can't pay people under 18 yet. Their money is safe.",
      action: { label: "Open Money", href: "/studio/money" },
    },
    "how-the-feed-works": {
      title: "How the feed works",
      lines: ["This is how Ruken picks the games you see."],
    },
    "get-your-game-on-ruken": { title: "Get your game on Ruken", lines: [first], action: studio },
    "try-it-early": {
      title: "Let people try my game early",
      lines: [
        "Under “When can people play it?”, choose “On a day I pick”. We check your game first, and it comes out by itself on that day.",
        "Until then, open Studio, then your game, then Playtesters. Send people the link, or let players ask.",
        "When somebody asks, answer there. We tell the people you say yes to.",
        "The playtest ends the moment your game comes out.",
      ],
      action: studio,
    },
    github: {
      title: "Put your game on GitHub",
      lines: ["GitHub is a free website that keeps your game's files. Ruken copies your game from there."],
      action: { href: "https://github.com/new", label: "Make a repository on GitHub" },
    },
    "ruken-kit": {
      title: "Pause and mute your game with Ruken",
      lines: [
        "The Ruken kit is a small script. It tells your game when to stop and when to turn its sound off.",
        "Put the first line below in index.html, before your game's own script.",
        "Put the other lines in your game, and fill in what stops it and what turns its sound off.",
        "Open Studio, then your game. Under Try it first, tap Play it. Pause, and your game should stop.",
      ],
      note: "Your game still runs if the kit can't load.",
      action: studio,
    },
    terminal: {
      title: "Send your game from a terminal",
      lines: [
        "Install Node 22 or newer from nodejs.org. It's free.",
        "Run the first line below. Your browser opens. Press Yes there, once.",
        "Run the second line with your game's name. It answers with your game's address on Ruken.",
        "Run the third line with that address and your own .zip file. index.html must be at the top of it.",
        "For everything else a terminal can do, run npx @ruken/cli help all.",
      ],
      note: "You can take a computer's access away any time, at ruken.io/me/computers.",
      action: studio,
    },
    "record-screen": { title: "Record your screen", lines: [record, ...clips] },
    // What each engine needs was read in its makers' own pages in December 2026.
    "web-game": {
      title: "Put a web game on Ruken",
      lines: [
        "Made with Three.js, PixiJS, Phaser or your own code? Run your project's build. In many projects that's npm run build.",
        "Open the folder it makes, often called dist. Check index.html sits at the top of it.",
        'Look in index.html. File names must not start with a slash. With Vite, put base: "./" in vite.config.js and build again.',
      ],
      action: studio,
    },
    godot: {
      title: "Put a Godot game on Ruken",
      lines: [
        "In Godot 4, open Project, then Export. Press Add and pick Web. If Godot asks for export templates, let it get them.",
        "Leave Thread Support and Extensions Support off.",
        "Press Export Project. Make a new empty folder and save the game in it as index.html. Don't rename the files after.",
      ],
      action: studio,
    },
    unity: {
      title: "Put a Unity game on Ruken",
      lines: [
        "In Unity 6, open File, then Build Profiles. Pick Web and press Switch Platform. In older versions, it's Build Settings and WebGL.",
        "No Web there? Open Unity Hub and add Web Build Support to your version of Unity.",
        "Press Build and pick a new empty folder. Unity puts index.html, Build and TemplateData in it. Keep them together.",
      ],
      action: studio,
    },
    gamemaker: {
      title: "Put a GameMaker game on Ruken",
      lines: [
        "In GameMaker, press the target button at the top right and pick HTML5. The one called GX is different and won't work here.",
        "Open Build, then Create Executable. Save it as a zip.",
        "Open the zip and take everything out into a new empty folder. Check index.html is in it.",
      ],
      action: studio,
    },
    bevy: {
      title: "Put a Bevy game on Ruken",
      lines: [
        "Bevy games build for the web with the Bevy CLI, a tool made by the Bevy community. Install it first.",
        "Open a terminal in your game's folder and run the command below.",
        "Your game is in target/bevy_web, inside a folder with its name. Check index.html sits at the top of it.",
      ],
      action: studio,
    },
    unreal: {
      title: "Put an Unreal game on Ruken",
      lines: [
        "You need Unreal Engine 5.9 or newer, on Windows. Its web version is new. Set it up first with Epic's guide, linked below.",
        "Made with Blueprints alone? Add one C++ class first, under Tools, New C++ Class. Unreal can't package it for the web without one.",
        "Open Platforms, then Package Project. Under Package For, pick Wasm. Under Build Configuration, pick Shipping.",
        "In the same menu, press Package Project and pick an empty folder. Your game is the folder called Wasm inside it.",
        "Make a .zip of that Wasm folder. Leave out the one called Wasm-Debug.",
      ],
      note: "Have an older game that Unreal 4 packaged for HTML5? If it opens from an index.html and no file is bigger than 50 MB, it may work too.",
      action: studio,
    },
  },
  /** The guides for each engine share their ending, and each says what tends to go wrong with it. */
  engines: {
    title: "Made with a game engine?",
    then: "Then put it on Ruken",
    ship: [
      "Make a .zip of everything in that folder, with index.html at the top of it.",
      "In Studio, when it asks where your game's files are, choose On my computer. Then pick the .zip. Is your game on GitHub? Choose On GitHub instead, then your project and the folder that has index.html in it.",
      "Under Try it first, press Play it.",
    ],
    /** Unreal's files are too big for GitHub. */
    zip: [
      "In Studio, when it asks where your game's files are, choose On my computer. Then pick the .zip.",
      "Under Try it first, press Play it. Use Chrome or Edge on a computer.",
    ],
    zipSize:
      "In an Unreal game, Ruken takes files up to 200 MB each. The whole game can be up to 500 MB, in up to 1,500 files.",
    size: "Ruken takes files up to 50 MB each. The whole game can be up to 500 MB, in up to 1,500 files.",
    fixes: "If it doesn't start",
    fix: {
      "web-game": [
        "A black screen often means the game can't find a file. A name like /game.js should be game.js.",
        "Send the folder your build makes, not the one with your source code.",
      ],
      godot: [
        "Check Thread Support and Extensions Support are off, then export again. Ruken can't run a game that needs them.",
        "In Project Settings, use the Compatibility renderer. It's the one that works on the web.",
        "Games written in C# can't make a web version in Godot 4 yet.",
      ],
      unity: [
        "In Player Settings, turn off native C/C++ multithreading, then build again. Ruken can't run a game that needs it.",
        "Check the Build folder came along with index.html.",
      ],
      gamemaker: [
        "Check index.html is at the top of your .zip, not inside another folder.",
        "Don't use show_message. Its box doesn't open on Ruken.",
      ],
      bevy: [
        "Check you built with --bundle. It puts index.html and your assets folder together.",
        "Is one file bigger than 50 MB? Turn off the Bevy features your game doesn't use, then build again.",
      ],
      unreal: [
        "Only Chrome and Edge can run it, and it plays best on a computer. In Safari and Firefox, Ruken tells players which browser to use.",
        "Does it start in the wrong level? In Project Settings, open Maps & Modes and set Game Default Map.",
      ],
    },
    install: { label: "Install the Bevy CLI", href: "https://thebevyflock.github.io/bevy_cli/cli/install.html" },
    epic: {
      label: "Read Epic's guide",
      href: "https://dev.epicgames.com/documentation/en-us/unreal-engine/packaging-your-project-for-webassembly",
    },
    command: "bevy build --release web --bundle",
  },
  feed: [
    {
      title: "How it works today",
      lines: [
        "Everyone sees the same feed.",
        "Every new game gets a fair start. New games go near the top so they get seen. Good games rise because people play them.",
        "Only real play counts. The game is on your screen and you're using it. A game left in a hidden tab adds nothing.",
        "A maker playing their own game adds nothing. Neither does Ruken's staff playing it.",
        "Games that are level swap places from day to day.",
        "When you have seen every game, the feed goes round again. While Ruken has only one, it ends after that one.",
        "Games made for adults aren't in the feed.",
        "For makers. You can add more than one clip for a game. If people watch your clip but don't tap Play, we'll tell you. Numbers in Studio shows which clip gets the most people playing.",
        "What we keep to ourselves. We keep the exact numbers to ourselves so the feed can't be cheated.",
      ],
    },
    {
      title: "What we never do",
      lines: [
        "Nobody can pay to move a game up the feed. Paying more adds nothing.",
        "Ruken has no ads.",
        "We don't sell your data.",
        "Every number we show, like plays and likes, comes from real people.",
      ],
    },
  ],
  helper: "Let an AI helper do it",
  copy: "Copy the prompt",
  read: "Read the prompt",
  copied: "Copied. Paste it into your AI helper.",
  manual: "If you can't copy it, open Read the prompt, then select the words and copy them yourself.",
  intro:
    "Use an AI coding helper? Copy this and paste it in. It gets your game ready to send. Then it tells you what's left to do on Ruken.",
  prompt: [
    "Help me put my game on Ruken (ruken.io). Ruken is a website where people find web games and play them. It takes a game as a .zip file or from GitHub, and runs it in a web browser, on phones and on computers.",
    "Please get my game ready to send. Don't change how the game plays. Ask me before you delete anything or publish it.",
    "Make the game run in a web browser, starting from a file called index.html. If it was made with a game engine, export it for the web (HTML5 or WebGL).",
    "Make it work on a phone (touch, a screen taller than wide) and on a computer (mouse and keyboard, a screen wider than tall). It should fit the window at any size.",
    "Put index.html at the top of the game folder. Use relative paths like game.js. Use real files only, without links or Git LFS. Tell me which websites the game uses, for scripts, fonts or anything else.",
    "Make a .zip of the game with index.html at the top of it. If the game is already on GitHub, tell me the repository's name, its branch, and the folder that holds index.html instead.",
    "Help me record clips of my game. " + clips.join(" ") + " " + maker.questions.pictures,
    "When you're done, tell me how to finish in a browser. Sign in at ruken.io, open Studio at ruken.io/make, press Add a game, answer the questions, try the game, read the maker deal and press Send for a check.",
  ].join("\n\n"),
  need: "What you need",
  needs: [
    "Your game, running in a web browser. It starts from a file called index.html.",
    "Your game in a .zip file, or on GitHub.",
    "A clip of your game being played. Upright clips are for phones and wide ones are for computers.",
    maker.questions.pictures,
    ...clips,
  ],
  steps: "Step by step",
  guide: [
    {
      title: "1. Join Ruken",
      lines: ["Join Ruken with your email. We send you a code to check it's you. Already joined? Sign in."],
    },
    {
      title: "2. Add your game",
      lines: [
        "Open Studio. Give your studio a name and press Add a game.",
        "Give your game a name and one line about it. Then add its files. On your computer? Pick a .zip with index.html at the top. On GitHub? Connect it, choose your project and tell Ruken which branch and folder hold index.html.",
        "Add clips and pictures, tell players about your game and pick what kind it is. Say how to play, what websites it uses and what's in it. No game may have pornography, gambling or ads.",
        "Choose when people can play. To let people try it early, open Playtesters in your game and send them the link.",
      ],
    },
    {
      title: "3. Check it, then send",
      lines: [
        "Under Try it first, press Play it. Check your answers. The first time, read the maker deal and press I agree. Press Send for a check.",
      ],
    },
    {
      title: "4. Wait for a person to look",
      lines: [
        "A person checks every game. Your game's page in Studio says when you'll hear. If we send it back, it says what to fix. Fix it and send it again.",
      ],
    },
    {
      title: "5. Players find it",
      lines: [
        "Once it's live, your game has its own link, like ruken.io/g/your-game. Press See it on Ruken to get it.",
      ],
    },
  ],
  // Step 4 once Ruken's AI looks at a game first (src/features/pages/check.ts).
  aiFirst: {
    title: "4. Wait to hear",
    lines: [
      "Our AI looks first and turns down only the obvious noes, such as a game that doesn't start or has ads. A person plays everything else. Your game's page in Studio says when you'll hear. If we send it back, it says what to fix. Fix it and send it again.",
    ],
  },
  later: "Change it later",
  change:
    "Open your game in Studio to change anything. A person checks the change, and players keep playing the old version while you wait. You can take your game off Ruken at any time.",
  fixes: "If Ruken can't start your game",
  fix: [
    maker.gameFiles.noFolder,
    maker.gameFiles.noIndex,
    "Replace links and files stored with Git LFS with the files themselves.",
  ],
  github: [
    "Make a free account on GitHub.",
    "Make a new repository. That's GitHub's word for a place that keeps one game. Give it your game's name.",
    "Upload your game's files, everything in the folder that has index.html in it. GitHub takes up to 100 files at a time. If you have more, upload them in a few goes.",
    "Save it. GitHub calls this “Commit changes”.",
    "Come back to Ruken and choose Connect GitHub.",
  ],
  folder: "Set up your game's folder",
  setup: [
    "Ruken starts your game from a file called index.html.",
    "Open index.html on your own computer first. If your game runs in your browser, it's ready.",
    "If your game was made with a game-making tool, export it for the web first. The tool may call this “Web” or “HTML5”.",
    "If index.html sits inside another folder, tell Ruken which one. Under Which folder? write the folder's name, like web/build.",
  ],
  recording: [
    {
      title: "On a phone or tablet",
      devices: [
        {
          title: "iPhone or iPad",
          lines: [
            "Open Settings, then Control Center. Add Screen Recording.",
            "Swipe down from the top right corner of the screen. On a phone with a Home button, swipe up from the bottom instead.",
            "Press the round record button. Wait for the count of three.",
            "Open your game and play it.",
            "Swipe down again and press the record button to stop. Your video is in Photos.",
          ],
        },
        {
          title: "Android phone",
          lines: [
            "Swipe down from the top of the screen. Swipe down again if you need to.",
            "Choose Screen record. Some phones call it Screen recorder.",
            "Press Start.",
            "Open your game and play it.",
            "Swipe down and press Stop. Your video is in Photos or Gallery.",
          ],
        },
      ],
    },
    {
      title: "On a computer",
      devices: [
        {
          title: "Windows computer",
          lines: [
            "Open your game in your browser.",
            "Press the Windows key and the letter G together. The Game Bar opens.",
            "For the upright video, make your browser window taller than wide first, like a phone's screen. For the wide video, make it wider than tall.",
            "Choose Capture, then the round record button.",
            "Play your game, then choose the stop button. Your video is in your Videos folder, in Captures.",
          ],
        },
        {
          title: "Mac",
          lines: [
            "Open your game in your browser.",
            "Press Shift, Command and 5 together.",
            "For the wide video, choose Record Entire Screen, then Record.",
            "For the upright video, choose Record Selected Portion instead. Drag the box until it is taller than wide, like a phone's screen, then choose Record.",
            "Play your game, then press the stop button at the top of the screen.",
            "Your video is on your Desktop. Ruken takes this kind of file.",
          ],
        },
      ],
    },
    {
      title: "Too big?",
      devices: [
        {
          title: "A phone or tablet",
          lines: [
            "Open your video in Photos.",
            "Choose Edit.",
            "Drag the two ends of the strip at the bottom in, so only the part you want is left.",
            "Choose Done. It is saved.",
          ],
        },
        {
          title: "QuickTime Player",
          lines: [
            "Open your video in QuickTime Player. It comes with every Mac.",
            "Choose Edit, then Trim.",
            "Drag the two yellow ends in, then choose Trim.",
            "Choose File, then Save.",
          ],
        },
      ],
    },
  ],
} as const;
