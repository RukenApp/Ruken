import {
  ADULT_AGE,
  CODE_LIFETIME_MS,
  DELETION_WAIT_DAYS,
  KEY_UNUSED_DAYS,
  PENDING_MS,
  SESSION_SECONDS,
  STAFF_SESSION_SECONDS,
  WELCOME_BACK_MAX_AGE_SECONDS,
} from "../../account-rules.ts";

const sessionDays = SESSION_SECONDS / 86400;
const pendingMinutes = PENDING_MS / 60000;

const openIn = "Sign-up is open in the United States, Canada, Australia, New Zealand and Japan.";

export const words = {
  locale: "en",
  terms: {
    title: "Terms",
    intro: "These are the rules for using Ruken. By making an account, you agree to them.",
    short: [
      "One account per person. Sign in with your email and a password. Keep your code to yourself: Ruken never asks for it.",
      "Games run in your browser. Your saves stay with your account. A game can be taken down; if it is, your saves are kept.",
      "Free until Ruken launches.",
      "Reviews, talks, clips and your page are yours. You let Ruken show them on Ruken. We take down what breaks the rules.",
      "Makers own their games and agree to the maker deal in Studio. Every game is played by a person before it goes out.",
      "Tell us with Report a problem. We can pause an account that breaks the rules, and we tell you why. If it's about harm to a child, we may only say it was something we don't allow.",
    ],
    what: {
      title: "What Ruken is",
      bullets: [
        "Ruken is a place to find and play games in your browser.",
        "Watching is free. Anyone can watch the feed without an account.",
        "You need an account to play. It's free until Ruken launches.",
        "Makers put their games on Ruken. Each maker has a page with their games and links.",
      ],
      after:
        "These rules cover ruken.io and the command line tool. The code other people wrote for them has its own licenses, on the Licenses page.",
    },
    who: {
      title: "Who can join",
      bullets: [
        // The owner said yes to every line about 18 on 2026-12-31.
        `You must be ${ADULT_AGE} or older to make an account, wherever you live.`,
        openIn,
        "One person, one account. Use an email that's yours.",
        `If you're under ${ADULT_AGE} and already have an account, it's locked until you turn ${ADULT_AGE}. You can still sign in to download your details or delete your account.`,
      ],
    },
    account: {
      title: "Your account",
      bullets: [
        "Keep your password to yourself. What happens on your account is up to you.",
        "You can change your password, or delete your account, at any time in Settings.",
      ],
    },
    membership: {
      title: "What it costs",
      bullets: ["Ruken is free until it launches. You don't give a card or payment method to join."],
    },
    games: {
      title: "Games on Ruken",
      bullets: [
        "Makers make the games, not Ruken. A person at Ruken checks each game before it goes on Ruken.",
        `Games made for adults (${ADULT_AGE}+) aren't on Ruken for now.`,
        "A game plays apart from Ruken. It never gets your sign-in or your account.",
        "A maker can take their game off Ruken at any time, so a game you like may go away.",
      ],
    },
    rules: {
      title: "What no game may have",
      after: "A person at Ruken checks for these before a game goes on Ruken. A game that breaks them comes off.",
      bullets: ["No pornography.", "No gambling.", "No ads. A game can't show ads of any kind."],
    },
    fair: {
      title: "Play fair",
      bullets: [
        "Don't try to break into Ruken, or into anyone's account.",
        "Don't use Ruken to break the law or to hurt anyone.",
        "Don't put anything on Ruken that you don't have the right to share.",
        "Don't use Ruken if US sanctions law says we can't serve you.",
      ],
    },
    post: {
      title: "What you post",
      text: "What you post on Ruken is yours. You let us keep it, copy it and show it to run Ruken, for free, until it's deleted. Only post what you made or may share. We may take down anything that breaks these terms.",
    },
    copied: {
      title: "Copied work",
      text: "If something here copies your work, send us a notice from the Copied work page. We take it down quickly. We close the accounts of people who keep putting up what isn't theirs.",
    },
    pause: {
      title: "If we pause or close your account",
      text: "We can pause or close an account that breaks these rules. We tell you why, unless the law or someone's safety stops us. You can ask us to look again. You can delete your account at any time.",
    },
    makers: {
      title: "If you make games",
      text: "Before you send your first game, you agree to the maker agreement. It says what you let Ruken do with your game and how makers are paid. Where this page and the agreement differ, the agreement wins.",
    },
    wrong: {
      title: "If something goes wrong",
      bullets: [
        "We work hard to keep Ruken running, but we offer it “as is”. We can't promise it will always work, or that every game will work on your device.",
        "If we owe you money for a problem, the most we owe is what you paid us in the 12 months before it, or $100 if that's more. We don't owe for things nobody could have expected.",
        "None of this limits what we owe for harm we caused on purpose or by being very careless, or any right your law says can't be taken away. In Australia and New Zealand, you keep your consumer guarantees.",
      ],
    },
    disagree: {
      title: "If we disagree",
      bullets: [
        "Write to us first. We both give it 30 days to put it right before going to court.",
        "The law of Illinois, in the US, applies, and its courts decide. You can use a small claims court where you live. If you're a consumer outside the US, you keep the rights your own law gives you, and you can go to court there.",
      ],
    },
    changes: {
      title: "Changes",
      text: "When a change matters to you, we email you at least 30 days before it starts, and ask you to agree the next time you open Ruken. If you don't agree, you can delete your account. We change the date at the top for every change.",
    },
    feedLink: "How the feed works",
    makerLink: "Read the maker agreement",
    licensesLink: "Licenses",
    copiedLink: "Copied work",
    contactLink: "Contact",
    privacyLink: "Read what we keep about you",
  },
  privacy: {
    title: "Privacy",
    short: [
      "You can watch the feed without an account.",
      "To make an account, we need your email, a password and your date of birth.",
      `We don't keep your birthday. We keep only the day you turn ${ADULT_AGE}.`,
      "Membership is free until Ruken launches. We don't take a card or payment method.",
      "We count how long members play each game, so we can pay the people who made it.",
      "Ruken has no ads, and no game on Ruken may have ads. We don't sell what we know about you.",
      "Some parts of Ruken are switched off for now, like reviews, talks and questions to makers. This page still covers them, because we keep what you left there.",
      `You can delete your account at any time. ${DELETION_WAIT_DAYS} days later, we remove your details, except the records listed under Deleting your account.`,
    ],
    keep: {
      title: "What we keep",
      bullets: [
        "The email you sign in with, and your phone number if you joined with one. We send codes and notes about your account to your email.",
        "Your password. We keep it scrambled, so nobody at Ruken can read it.",
        "Your name. The name you give when you join. People who follow you, your friends and anyone who sees your games see it.",
        "Your address. We make one from your name, so friends can find you and send you games.",
        // The owner said yes to this on 2026-12-28.
        "The language you picked. We keep it with your account, so Ruken and our emails use it wherever you sign in. We delete it with your account.",
        `Your age. We ask for your date of birth to check you're old enough to join. We keep only the day you turn ${ADULT_AGE}, so we know if you're under ${ADULT_AGE}. If you're too young to join, we keep nothing you typed.`,
        "We keep which Terms you agreed to, and when. We delete that with your account.",
        `While you sign up. Until you type the code we emailed, we keep your email, your scrambled password and the day you turn ${ADULT_AGE}, for up to ${pendingMinutes} minutes.`,
        `Where you're signed in. For each phone or computer you sign in on, we keep its internet address and the name of its browser. A sign-in lasts ${sessionDays} days after you last used Ruken, or until you sign out.`,
        `Your computers. If you let a computer use your Ruken (npx @ruken/cli sign-in), we keep its name, a scrambled copy of its key, and when it was let in and last used. A key stops working after ${KEY_UNUSED_DAYS} days unused, or when you remove it. Changing or resetting your password removes every computer.`,
        `While a computer asks to sign in. We keep the city and country it asked from, to show you before you say Yes. The code works for ${CODE_LIFETIME_MS / 60000} minutes, and old codes are cleared out as new ones come in.`,
        // The owner said yes to this on 2026-12-29.
        "The wait list. While Ruken is invite only, if you join without an invite we keep that you're waiting and since when. Staff see your name, your Ruken address and when you joined. We delete that you waited when we let you in, or with your account. We keep a note of who let you in and when.",
        "Your member page. We keep your name and member address, one line about you, any picture, banner and links you add, and the order of your sections. If you put your page up, anyone can see your name and address. The counts are plain totals.",
        "Pictures and banners. A new picture or banner shows at once. Nobody at Ruken looks at it first. Anyone can report a page, and then a person at Ruken looks. We send your pictures to no outside checker.",
        "Links. We check the address of a new link against our own rules before anyone else sees it. We send it to nobody. If it doesn't pass, a person at Ruken looks at it.",
        "Your inbox. We work out your inbox from things already on Ruken: answers to you, likes, follows, and games you follow or wishlisted. We keep when you last looked and which kinds you asked us to flag.",
        "Questions to a maker. When you ask a maker for help, the maker's team can read your question and what you write after it. Ruken staff read it only if you or the maker reports a message. Then they see that message and the ones before it. We delete it when you delete your account. People in Japan can't send or get these.",
        "You can report anyone's page. We keep which page, your reason, any words you wrote and when. Only staff read the report. You can choose to mute the person once the report goes through.",
        "Reports. When you report something, we keep a note of what we decided for 90 days so we can tell you. We never tell anyone who made a report.",
        // The owner said yes to this on 2026-12-31.
        "Messages to Ruken. If you write to us from the Contact page, we keep what you typed, your email, your language, when it came, what we did and our answer. Some forms also ask for your name, address or phone number, and we keep those too. Staff read it. A notice about copied work can be shown to the person who put the work up, and an answer to a notice goes to the person who sent it. We delete it a year after we answer. If it's about a private picture, copied work, or police and courts, we delete it 3 years after.",
        "When Ruken acts. If we send a game back, take something down, give a warning or pause an account, we keep what we did, when and why. Staff can also write notes about an account. We keep these after an account is deleted. They name the account by a code, and we hide phone numbers, emails and birth dates that staff type in notes about an account.",
        "If we tell you about something we decided, the message stays in your inbox for 90 days. If you ask us to look again, we delete your words with your account. If you asked for a studio, they go when the studio is deleted.",
        "If we close an account for good, we keep a scrambled copy of its phone number and email, so they can't be used to join again. We keep it after the account is deleted.",
        `Harm to a child. If a picture or banner could harm a child, we lock it away and may report it to the CyberTipline, as the law asks. We keep the picture and who put it up, with their name, address on Ruken, phone number, the email they sign in with, the email they pay with if there is one, the day they turn ${ADULT_AGE}, country and region, when they joined, and up to 50 sign-ins with the internet address, the kind of device and roughly where. We keep this after the account is deleted. If we got it wrong and didn't report it, we delete what we copied about them after 7 days, unless another case about them is open or was reported.`,
      ],
    },
    // The owner's own yes to both, word for word (2026-12-22). The page has one from the day of `SHARES_SINCE`, and the other from the day of `FANS_SINCE`. Both days are theirs to set.
    shares:
      "Who shares your studio's money. We keep who shares it, each person's percent, and who said yes. Anyone can see your share on the studio's money page. We keep it after you delete your account, without your name.",
    fans: "Who brought you. If you join from a maker's link, we keep which maker it was, so we can pay them. They see how many people joined, never who.",
    // The owner's own yes to all three, word for word (2026-12-27). The page has them from the day of `DEEPER_SINCE`.
    deeper: {
      play: [
        "Where you came from. When you press Play while signed in, we keep what brought you to the game (the feed, a maker's page, Search or a friend) and whether you're on a phone, tablet or computer. We delete this when you delete your account.",
        "What makers see. A game's maker sees totals: how many people played, whether they came back, what brought them, what they played on, and the country they picked when they joined. Never who, and never a group under 10 people.",
      ],
      clip: "Clips you see. We count how often each clip is shown, watched for 3 seconds, and played from. We keep the counts, not who.",
    },
    // The owner's own yes, word for word (2026-12-27). The page has it from the day of `STUDIOS_SINCE`.
    team: "If you join a studio's team, we keep that you're on it, what you can do there and when you joined. The team can see your name, photo and what you can do, and so can visitors to the studio's page unless you hide yourself there. An invite is kept until you answer it or it's taken back. When you leave, we delete your place on the team.",
    // The owner's own yes, word for word (2026-12-28). The page has it wherever people can start studios.
    moved: "If you move a game to a studio, we keep that you had it before and when you moved it.",
    // The owner's own yes, word for word (2026-12-28). The page has it from the day of `EDITORS_SINCE`.
    editors:
      "If you change a studio's game, we keep what you changed and when, and the team can see it was you. If an Owner sends a change back, we keep what they wrote until you send it again. When you leave the team, your name comes off what you changed.",
    /** As the owner approved them on 2026-12-28. They show from the day in `HISTORY_SINCE` in features/studios/gate.ts. */
    history: [
      "When you or your team change a game, we keep what changed, when, and who did it. If it was done with a key made for a helper or a script, we keep the key's name too. If we sent new files from GitHub for them, we keep that. For words, answers, prices, colors and where the files came from, we also keep what was there before. We keep who sent it for a check, when players got it, if we checked it, and if it was undone, when and by whom. Each change stays for up to a year. In a studio, its Owners and the people who can edit can see the changes and who made them. When you leave a team, your name and your keys' names come off the changes there.",
      "If you make a key for an AI helper or a script, we keep its name, a scrambled copy of the key, which games it is for, what it can do, and when it was made and last used. We delete that when you remove the key, change your password, leave that team or delete your account. The key's name stays on the changes it made for up to a year, or until you leave that team. If you ask us to send new versions from GitHub, we keep who turned that on and when, the newest version we saw, and when we looked. We delete that when it's turned off.",
    ],
    /** As the owner approved them on 2026-12-31. They show from the day in `USING_SINCE` in features/studios/gate.ts. */
    using: [
      "If you use Ruken as a studio, we keep what you follow, like or save, what you undo, and when, for up to a year. Its Owners and the people who can edit can see it was you. When you leave the team, your name comes off it.",
      "We keep which studio you're using on each phone or computer, until you switch back or sign out.",
    ],
    notices: {
      keep: "If you make games, we email you when something happens with them or your studio, like a question, a review, a sale, someone joining your team or news from Ruken. You pick what we send in your Studio. We keep what you picked and when, and when we last sent you news. We delete all of it with your account.",
      resend:
        "Resend sends our emails: codes, notes about your account, answers when you write to us, and news about games you make or your studio.",
    },
    // The owner's own yes, word for word (2026-12-31). The page has it where our AI translates what people read.
    translations:
      "When someone reads Ruken in another language, we send the public words on that page, such as a game's page, a review or a talk, to Anthropic, whose AI translates them. We don't send who wrote them. We keep the translation until the words are changed or deleted. Anthropic doesn't train its AI on them. It deletes them within 30 days, unless it has to keep them longer for the law or because they break its rules.",
    // The owner's own yes, word for word (2026-12-29, and 2026-12-31 for makers someone follows). The page has them from the day of
    // `PLAYER_EMAILS_SINCE`.
    playerEmails: {
      keep: "If you're 18 or older and have an email on your account, we email you when you get into a playtest, a game on your wishlist comes out or a maker you follow puts up a new game. You can turn each off in Settings. We keep what you picked and when, and when we last sent you this news. We delete all of it with your account.",
      resend:
        "Resend sends our emails: codes, notes about your account, answers when you write to us, news about your playtests, wishlist and makers you follow, and news about games you make or your studio.",
    },
    // Not read by the owner yet. The page has these only where someone can be paid, which is nowhere real.
    paid: [
      "How you're paid. Coinflow keeps your bank details and checks who you are. We keep the last 4 numbers and your bank's country, or your wallet address, until you delete your account.",
      "If you can be paid. We keep whether your ID check passed, whether you pay tax in the US or somewhere else, and whether your tax form is done. We never see your ID or your tax number. We delete this when you delete your account.",
    ],
    safe: {
      title: "Keeping your account safe",
      bullets: [
        "We count tries from each internet address for a short time, to slow down people who guess passwords.",
        "If someone types the wrong password for an email or a number too many times, we pause sign-in for it for an hour. We keep it scrambled for this.",
      ],
    },
    age: {
      title: "Age checks",
      text: `Games made for adults (${ADULT_AGE}+) are off Ruken for now, so nobody's age is checked with their face. If Didit checked yours before, we keep the answer and the day you turn ${ADULT_AGE}, never the picture or ID.`,
    },
    texts: {
      title: "Texts",
      bullets: [
        "Ruken doesn't send texts now. Twilio sent the ones we sent before.",
        "We keep a note that a text went out and when. That note doesn't hold your number.",
        openIn,
      ],
    },
    membership: {
      title: "Your membership",
      bullets: [
        "Joining is free until Ruken launches. We don't take a card or payment method, and nothing is sent to a payment company.",
        "We keep your plan, whether your membership is running, and when you joined. Before paid plans start, we'll update this page and ask you to add a payment method before any charge.",
      ],
    },
    play: {
      title: "What you play",
      beat: (seconds: number) =>
        `While you play, your browser tells us every ${seconds} seconds if you're still playing: the tab is showing, the game is on screen, and the game has your keys and taps.`,
      bullets: [
        "Each time you press Play, we keep which game, when, and your account if you're signed in.",
        "This is how we measure play time. Members' play time decides how their money is shared between makers, and which games come first in the feed.",
        "Games run on their own address, apart from Ruken, and never see your sign-in. A game can talk to other websites its maker named, and those websites see your internet address, as any website does.",
      ],
    },
    feed: {
      title: "Your feed",
      bullets: [
        'If you\'re signed in, you can tell your feed what you want more of and less of: from a game in the feed, from Your feed in your account, or by answering "Good pick?". We keep what you chose, and when.',
        "You see all of it on Your feed, and you can take any of it off. Start over forgets all of it. Turning off Learn from what I watch keeps nothing new, and turning it back on starts fresh.",
        "It's gone when you delete your account.",
      ],
    },
    clip: {
      title: "What you do on a clip",
      bullets: [
        "Games you like, save or repost. When you press Like, Save or Repost on a game, we keep which game, which one you pressed, and when. Everyone sees how many people like a game. Your friends (people you follow who follow you back) also see your name on the games you like, and your picture if you are an adult; nobody else sees who. It's gone when you press it again, or when you delete your account.",
        "More or less like this. We keep which game, what you chose and when, to change your feed.",
        "Games you report. If you report a game, we keep which game, what you said was wrong, any words you wrote, and when. Only Ruken's staff read it. The game's maker never sees who reported it. It's gone when you take it back, or when you delete your account.",
        "When you tap, your device sends a short id with it so a tap sent twice counts once. We keep the id for a day.",
      ],
    },
    friends: {
      title: "Following, friends, and sends",
      bullets: [
        `Makers and games you follow. We keep who and what you follow and when. On a public adult page, anyone can open the lists of followers and people followed. If you are under ${ADULT_AGE}, only friends can open yours. Only you can see which games you follow. We remove the follow when you unfollow, or when you or the maker delete your account.`,
        "Friends are people you follow who follow you back.",
        "What friends see. Only friends can see what you're playing now, what you played this week and what you just earned. All three switches start on. You can turn each one off in Settings.",
        "People you block, mute or restrict. We keep your choices in the People list in Settings. We never tell the other person. Muting hides their posts from you. Restricting hides your activity from them. Only they can see their replies to your reviews and talks, apart from staff and the game's maker in Studio.",
        "Blocking hides your page from their account, stops you following each other and clears the games and talks you shared with each other. Unblocking brings none of them back. A block only applies to a signed-in account. Signed-out visitors can still see public adult pages.",
        "Games friends send you. When a friend sends you a game, we keep who sent which game to whom, when, and when you first saw it. When you remove a game from Your turn, we never tell the sender. All of it goes when either of you deletes your account.",
      ],
    },
    wish: {
      title: "Games you want",
      text: "On a game that isn't out yet, you can press Wishlist. We keep which games you picked and when, and we tell you when they come out. Nobody else sees your list. Makers see how many people wishlisted their game, never who. A game goes when you take it off your list, and the whole list goes when you delete your account.",
    },
    reviews: {
      title: "Reviews and talks",
      bullets: [
        "We show your stars and words, your answers, talks and replies with your name.",
        "We keep reports you make on a review, an answer, a talk or a reply, and reports made on yours. Staff see what was reported, why and when.",
      ],
    },
    testing: {
      title: "Playtesting",
      text: "When a game isn't out yet, you can ask to playtest it, and its maker can invite you or send you a link. We keep that you asked or joined, how, what the maker answered, and when. The maker sees your name, your page's address, your picture and when you asked or joined. If you stop asking or leave, we delete it. If the maker said no or ended your playtest, we keep that until you delete your account. We keep makers' invite links too, old ones included, so an old link still opens the game's page.",
    },
    makers: {
      title: "If you make games",
      bullets: [
        "Your page: its address, your name, one line about you, your photo, your links and your colours. The same age limits apply as on a member page.",
        "We count visits to your page and taps on your links. We keep the counts, not who.",
        "Your games: the files we copy from your GitHub, your clips, and your answers about each game. Staff notes about each game are kept too.",
        "Your GitHub: which of your GitHub accounts and repositories you let Ruken read. We read the game files you pick from them.",
        "The maker agreement: which version you agreed to, and when. And for each game, when you said it's yours or that you have permission.",
        "If you report a maker's page, we keep which page, your reason, any words you wrote, and when. Only staff read the report.",
      ],
    },
    cookies: {
      title: "Cookies and your browser",
      text: "Ruken has no cookies for ads, and none that follow you to other websites. You can change your choices any time on the cookies page.",
    },
    share: {
      title: "Who we share with",
      text: "These companies handle some of your details for us. PostHog does only when you choose it.",
      after:
        "We don't sell what we know about you, and we don't share it for ads. So if your browser sends a “do not sell” signal, there's nothing to switch off.",
      bullets: [
        "Cloudflare runs the website, keeps game files, clips and photos. Its network sees your internet address to bring you each page. It also counts visits, only when you choose it.",
        "Neon keeps our database.",
        `Didit checked ages, while Ruken had ${ADULT_AGE}+ games.`,
        "Twilio sent our texts and checked phone numbers, while Ruken sent texts.",
        "Resend sends our emails: codes, notes about your account, and answers when you write to us.",
        "GitHub lets Ruken read the repositories makers pick. Its computers also make the nightly copy of our database.",
        "Sentry helps us find errors.",
        "PostHog counts what people watch and press, and keeps it in the EU.",
        "Zoho holds our mailbox: what you email us, and our answers, until we delete them.",
      ],
    },
    where: {
      title: "Where your details are",
      text: "We keep your details in the United States. Some of the companies that help us work in other countries too. The laws there may differ from yours.",
    },
    police: {
      title: "Police and courts",
      text: "We give someone's details to the police or a court only when the law makes us, or when someone could be badly hurt. We tell that person first, unless the law or someone's safety stops us.",
    },
    errors: {
      title: "Errors and counting",
      text: "Cloudflare and PostHog count only with Shows what people like on. Cloudflare counts visits. Your browser tells it which page you opened, the page you came from, your kind of browser and device, and how fast the page loaded. It works out your country from your internet address, and doesn't keep the address. It uses no cookies, and we can't tell who you are from it. PostHog counts what people watch and press, and keeps it in the EU. When something breaks on our own computers, Sentry always gets a report, without who you are. Your browser reports what breaks only with Finds what breaks on. You can use all of Ruken with both off.",
    },
    logs: {
      title: "Logs",
      text: "Cloudflare's network sees your internet address to bring you the page. What we keep about an account is what this page lists above.",
    },
    long: {
      title: "How long we keep it",
      text: "While you have an account, we keep what this page lists. After you delete it, the records listed under Deleting your account stay.",
    },
    choices: {
      title: "Your choices",
      bullets: [
        'Delete your account: open Settings, then "Delete my account".',
        'Change your password: open Settings, then "Password".',
        `Remove a computer: open Settings, then "Where you're signed in", then "Remove" under Your computers.`,
      ],
    },
    ask: {
      title: "What you can ask for",
      text: "Wherever you live, you can ask to see what we keep about you, get a copy, have it fixed or have it deleted. Ask from the Contact page. We check it's you and answer within 4 weeks. If you don't like our answer, ask us to look again, or tell the privacy office where you live.",
    },
    under: {
      title: `Under ${ADULT_AGE}`,
      bullets: [
        `Ruken is for people ${ADULT_AGE} and up. If you're younger, you can't make an account.`,
        `If you're under ${ADULT_AGE} and already have an account, it's locked until you turn ${ADULT_AGE}. We keep what's on it. You can still sign in to download your details or delete your account.`,
        "If you asked a parent about your feed before, we keep a scrambled copy of their number or email, their answer and when they gave it, until you delete your account.",
        `If you're under ${ADULT_AGE}, or we don't know your age, you don't see games made for adults.`,
        `If you're under ${ADULT_AGE}, your page is for friends only. Others see just your name, address, counts and Follow. Nobody else, even a friend, sees your picture, banner or links. Only signed-in members can find you in Search, and only by your whole address.`,
      ],
    },
    delete: {
      title: "Deleting your account",
      bullets: [
        `When you delete your account, your membership ends at once. You're signed out everywhere, and every computer you let in is removed. You have ${DELETION_WAIT_DAYS} days to change your mind: just sign in again.`,
        `After ${DELETION_WAIT_DAYS} days, we remove your phone number, email, name and age, your page, photo and links, your GitHub connection and your list of games. Games that are up on Ruken stay up, with their files, clips and pictures, and Ruken looks after them. Your other games go, with their files, clips and pictures. If we closed your account for good, a scrambled copy of your phone number and email stays. If we locked something of yours because it could harm a child, what we copied for that stays too, unless we got it wrong.`,
        "At the same time, we remove your banner, section choices and What friends see switches. We clear blocks, mutes and restrictions in both directions.",
        "Some records stay, with no phone number or email on them: payments, play time, which agreement a maker agreed to, when they said a game is theirs, and that texts went out. We need them to keep our money records right. What staff decided about your account and why, and the notes staff wrote about it, stay too. They name the account by a code.",
        "If you made games, each game's name and line, the GitHub repository it came from, and staff notes about it stay too. A repository's name often holds your GitHub name.",
        "Twilio keeps its own records under its own rules.",
        // The owner said yes to this on 2026-12-31.
        "Safety copies. Each night we make a locked copy of our database, and a second copy of the files on Ruken, so a failure can't lose them. GitHub's computers make the first, and Cloudflare stores both. Something you delete can stay in these copies for up to 14 more days. We use them only to check them and to put Ruken back after a failure.",
      ],
    },
    changes: {
      title: "Changes",
      text: "When Ruken changes what it keeps, this page changes too, and so does the date at the top.",
    },
    termsLink: "Read the terms",
    cookiesLink: "Cookies",
    contactLink: "Contact",
    feedLink: "How the feed works",
  },
  storage: {
    consent: { purpose: "Remembers the day and your two choices.", duration: "One year." },
    language: { purpose: "Remembers the language you picked.", duration: "One year." },
    video: {
      purpose: "Video quality. We keep your choice on this device so clips play the way you picked.",
      duration: "Until you clear it.",
    },
    motion: {
      purpose: "Animations. We keep your choice on this device so screens move, or hold still, the way you picked.",
      duration: "Until you clear it.",
    },
    session: {
      purpose: "Keeps you signed in.",
      duration: `Up to ${sessionDays} days after you last used Ruken, or until you sign out.`,
    },
    staff: {
      purpose:
        "Staff sign-in. If you work at Ruken, we keep a second sign-in on this device while you use the staff pages.",
      duration: `Up to ${STAFF_SESSION_SECONDS / 3600} hours, or until you sign out.`,
    },
    signup: {
      purpose: "Keeps your sign-up going while you type the code we emailed.",
      duration: `${pendingMinutes} minutes.`,
    },
    posthog: {
      purpose: "Lets PostHog count your browser once. It's there only while Shows what people like is on.",
      duration: "One year, or until you turn it off.",
    },
    welcome: {
      purpose: 'Says "Welcome back" once, after you undo deleting your account.',
      duration: `${WELCOME_BACK_MAX_AGE_SECONDS / 60} minutes.`,
    },
  },
  cookiePage: {
    title: "Cookies",
    short: [
      "Some cookies keep you signed in. Those always stay on.",
      "Others help us see what breaks and what people like. You pick.",
      "No ads, so no ad cookies.",
    ],
    choices: { title: "Your choices" },
    working: {
      title: "Keeps Ruken working",
      line: "Signing in, your language and your cookie choices.",
      always: "Always on",
    },
    breaks: { title: "Finds what breaks", line: "Tells us when a screen fails, so we can fix it." },
    likes: {
      title: "Shows what people like",
      line: "Counts visits, and what people watch and press. Never who you are.",
    },
    use: {
      title: "The cookies we use",
      text: "Ruken uses these cookies to keep things working. You choose whether Sentry finds what breaks in your browser, and whether Cloudflare counts visits and PostHog counts what people watch and press.",
    },
    long: {
      title: "How long they last",
      text: "Turning a switch off stops that tool at once and removes what it kept in your browser.",
    },
    saved: "Saved",
  },
} as const;
