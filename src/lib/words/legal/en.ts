import { ADULT_AGE, MIN_AGE, MIN_AGE_QUEBEC, CODE_LIFETIME_MS, DELETION_WAIT_DAYS, KEY_UNUSED_DAYS, PENDING_MS, SESSION_SECONDS, STAFF_SESSION_SECONDS, WELCOME_BACK_MAX_AGE_SECONDS } from "../../account-rules.ts";
import { words as common } from "../en.ts";

const sessionDays = SESSION_SECONDS / 86400;
const pendingMinutes = PENDING_MS / 60000;

// A line under NOT LIVE YET isn't true on ruken.io yet: its code isn't on main, or a switch or a day still holds it back. Before the
// pages' dates move, that ends and the mark goes, or the line goes. tests/features/pages/legal-words.test.ts holds the two together.
// What a mark waits for:
// - AI checks: Units A to D and H of the AI moderation spec, and its switch. Names and links are Unit F, pictures G, those in a game's
//   store N, clips J1 and J2, questions to a maker I, someone in danger M. No line says which posts we hide so far, so a hidden one
//   hints at nothing.
// - words that could harm a child: Unit H of that spec, the lock button for posts (t3/ai-looks-h6), and the one for messages, names,
//   lines, links and what is in a game (t3/ai-looks-h17) or in its store (t3/ai-looks-h18). They wait for no switch: a person can lock
//   these while the AI is off. On ruken.io that lock stays shut until this line is live. So does asking us to look again at a private
//   message, whose own line has the same mark. All three marks go in one commit, which also sets the day in src/lib/server/post-lock.ts.
// - store: Slice 9's spec, decision 27. COVERED_SINCE is set in the same commit. Deleting what games told us is its Unit N3. From that
//   day people with an older yes to "Shows what people like" are asked once more (t3/ask-again). An older no stays a no.
// - deleting an account, leftovers: the purge that also clears a live game's waiting version.
// - old numbers: only the text about a country opening, which Ruken can't send yet. What sends it also deletes each number. Main clears
//   the rest by now.
export const words = {
  locale: "en",
  terms: {
    title: "Terms",
    draft: "This is a draft. A lawyer has not checked it yet. It says how Ruken works today, and it will change before Ruken's public launch.",
    intro: "These are the rules for using Ruken. By making an account, you agree to them.",
    short: [
        "One account per person. Sign in with your phone number and a password. Keep your code to yourself: Ruken never asks for it.",
        "Games run in your browser, and your saves stay there. We don't have a copy, so they don't follow you to another phone or computer. A game can be taken down.",
        "Extras and season passes are yours to keep, even if the maker takes them out of the store. They can't be refunded.",
        `Free while Ruken is in public beta. ${common.join.price}`,
        "Reviews, talks, clips and your page are yours. You let Ruken show them on Ruken. We take down what breaks the rules.",
        "Makers own their games and agree to the maker deal in Studio. Every game is played by a person before it goes out.",
        "Tell us with Report a problem. We can pause an account that breaks the rules, and we tell you why. Sometimes we can't give the full reason, for example when the law or someone's safety is involved.",
      ],
    what: {
      title: "What Ruken is",
      bullets: [
        "Ruken is a place to find and play games in your browser.",
        "Watching is free. Anyone can watch the feed without an account.",
        "Playing needs a membership. Some games are free for everyone, and they say so.",
        "Makers put their games on Ruken. Each maker has a page with their games and links.",
      ],
    },
    who: {
      title: "Who can join",
      bullets: [
        `You must be ${MIN_AGE} or older to make an account, or ${MIN_AGE_QUEBEC} or older if you live in Quebec.`,
        "Sign-up is open to phone numbers in the United States and Canada.",
        "One person, one account. Use a phone number that's yours.",
        `If you're under ${ADULT_AGE}, you don't see games made for adults.`,
        `Before your first ${ADULT_AGE}+ game, Didit checks your age.`,
      ],
    },
    account: {
      title: "Your account",
      bullets: [
        "Keep your password to yourself. What happens on your account is up to you.",
        "You can change your password, or delete your account, at any time from You.",
      ],
    },
    membership: {
      title: "Membership",
      bullets: [
        "Free while Ruken is in public beta. You don't give a card or payment method to join.",
        common.join.price,
      ],
    },
    games: {
      title: "Games on Ruken",
      bullets: [
        "Makers make the games, not Ruken. A person at Ruken checks each game before it goes on Ruken.",
        "Games made for adults are shown only to adults.",
        "A game plays apart from Ruken. It never gets your sign-in or your account.",
        "A maker can take their game off Ruken at any time, so a game you like may go away.",
      ],
    },
    rules: {
      title: "What no game may have",
      after: "A person at Ruken checks for these before a game goes on Ruken. A game that breaks them comes off.",
      bullets: [
        "No pornography.",
        "No gambling.",
        "No ads. A game can't show ads of any kind.",
      ],
    },
    fair: {
      title: "Play fair",
      bullets: [
        "Don't try to play games without paying, or help others do it.",
        "Don't try to break into Ruken, or into anyone's account.",
        "Don't use Ruken to break the law or to hurt anyone.",
        "Don't put anything on Ruken that you don't have the right to share.",
      ],
    },
    post: {
      title: "What you post",
      text: "A review, an answer, a talk, or a reply is yours. Ruken may take down one that breaks these terms. A maker can answer or report it and cannot hide it.",
    },
    makers: {
      title: "If you make games",
      text: "Before you send your first game, you agree to the maker agreement. It says what you let Ruken do with your game and how makers are paid. Where this page and the agreement differ, the agreement wins.",
    },
    lawyer: {
      title: "Still to be written",
      text: "These parts aren't written yet: refunds, what Ruken answers for if something goes wrong, which law applies, and how a disagreement is settled. They'll be here before Ruken's public launch.",
    },
    changes: {
      title: "Changes",
      text: "When Ruken changes how it works, this page changes too, and so does the date at the top.",
    },
    feedLink: "How the feed works",
    makerLink: "Read the maker agreement",
    privacyLink: "Read what we keep about you",
  },
  privacy: {
    title: "Privacy",
    draft: "This is a draft. A lawyer has not checked it yet. It says what Ruken does today, and it will change before Ruken's public launch.",
    short: [
        "You can watch the feed without an account.",
        "To make an account, we need your phone number, a password and your date of birth.",
        `We don't keep your birthday. We keep only the day you turn ${ADULT_AGE}.`,
        "Membership is free during the public beta. We don't take a card or payment method.",
        "We count how long members play each game, so we can pay the people who made it.",
        "Ruken has no ads, and no game on Ruken may have ads. We don't sell what we know about you.",
        // NOT LIVE YET (AI checks)
        "An AI made by OpenAI may check what you post. We don't tell it who posted it.",
        `You can delete your account at any time. ${DELETION_WAIT_DAYS} days later, your details are gone, apart from a few records we keep.`,
      ],
    keep: {
      title: "What we keep",
      bullets: [
        "Your phone number. It's how you sign in. We text you codes and notes about your account.",
        "Your password. We keep it scrambled, so nobody at Ruken can read it.",
        "Your name. The name you give when you join. People who follow you, your friends and anyone who sees your games see it.",
        "Your address. We make one from your name, so friends can find you and send you games.",
        `Your age. We ask for your date of birth to check you're ${MIN_AGE} or older, or ${MIN_AGE_QUEBEC} or older in Quebec. We keep only the day you turn ${ADULT_AGE}, so we know if you're under ${ADULT_AGE}. If you're too young to join, we keep nothing you typed.`,
        "Where you live. We keep your country, and your state or province. It tells us how old you must be to join.",
        // NOT LIVE YET (old numbers, t3/clear-old-numbers): until then without the last sentence
        "If Ruken isn't open in your country yet. You can ask us to tell you when it opens. Then we keep your phone number and your country, to send you one text. We delete the number after that text, or when you delete an account that uses it.",
        `While you sign up. Until you type the code we texted, we keep your number, your scrambled password and the day you turn ${ADULT_AGE}, for up to ${pendingMinutes} minutes.`,
        `Where you're signed in. For each phone or computer you sign in on, we keep its internet address and the name of its browser. A sign-in lasts ${sessionDays} days after you last used Ruken, or until you sign out.`,
        `Your computers. If you let a computer use your Ruken (npx ruken sign-in), we keep its name, a scrambled copy of its key, and when it was let in and last used. A key stops working after ${KEY_UNUSED_DAYS} days unused, or when you remove it. Changing or resetting your password removes every computer.`,
        `While a computer asks to sign in. We keep the city and country it asked from, to show you before you say Yes. The code works for ${CODE_LIFETIME_MS / 60000} minutes, and old codes are cleared out as new ones come in.`,
        "Your member page. We keep your name and member address, one line about you, any picture, banner and links you add, and the order of your sections. If you put your page up, anyone can see your name and address. The counts are plain totals.",
        // NOT LIVE YET (AI checks, pictures): until then it ends "We send your pictures to no outside checker."
        "Pictures and banners. A new picture or banner shows at once. Nobody at Ruken looks at it first. Anyone can report a page, and then a person at Ruken looks.",
        // NOT LIVE YET (AI checks, names and links): until then its second sentence is "We send it to nobody."
        "Links. We check the address of a new link against our own rules before anyone else sees it. If it doesn't pass, a person at Ruken looks at it.",
        "Your inbox. We work out your inbox from things already on Ruken: answers to you, likes, follows, and games you follow or wishlisted. We keep when you last looked and which kinds you asked us to flag.",
        // NOT LIVE YET (AI checks, questions to a maker): until then without ", or if our AI hides it"
        "Questions to a maker. When you ask a maker for help, the maker's team can read your question and what you write after it. Ruken staff read it only if you or the maker report something in it, or if our AI hides it. We delete it when you delete your account.",
        "You can report anyone's page. We keep which page, your reason, any words you wrote and when. Only staff read the report. You can choose to mute the person once the report goes through.",
        "Reports. When you report something, we keep a note of what we decided for 90 days so we can tell you. We never tell anyone who made a report.",
        "When Ruken acts. If we send a game back, take something down, give a warning or pause an account, we keep what we did, when and why. Staff can also write notes about an account. We keep these after an account is deleted. They name the account by a code, and we hide phone numbers, emails and birth dates that staff type.",
        "If we tell you about something we decided, the message stays in your inbox for 90 days. If you ask us to look again, we delete your words with your account.",
        // NOT LIVE YET (words that could harm a child): nobody can ask about a private message before that
        "If you ask us to look again at a private message we took down, a person at Ruken reads that message again. We keep what you write to us until you delete your account. What we decide stays after that.",
        // NOT LIVE YET (AI checks, names and links): nothing takes a name or a line down before that
        "If we take down your name or your line, we keep the words for 90 days, so we can put them back. If you ask us to look again, we keep them at least until we answer. They go sooner if you write a new one or delete your account.",
        "If we close an account for good, we keep a scrambled copy of its phone number, so it can't be used to join again. We keep it after the account is deleted.",
        `Harm to a child. If a picture or banner could harm a child, we lock it away and may report it to the CyberTipline, as the law asks. We keep the picture and who put it up, with their name, address on Ruken, phone number, the day they turn ${ADULT_AGE}, country and region, when they joined, the email they pay with if there is one, and up to 50 sign-ins with the internet address, the kind of device and roughly where. We keep this after the account is deleted.`,
        // NOT LIVE YET (words that could harm a child)
        "We do the same with other things that could harm a child, even if you change or delete them first: a review, an answer, a talk, a reply, a message to a maker, your name, your line, a link, or a clip or picture in your game or in its store. What a maker writes back counts too. We keep the words or the file, which game it's about, where it was, and what it answered, without the name of whoever wrote that.",
        "If we locked something by mistake and reported nothing, we clear those details about the person, and our locked copy, 7 days after we find the mistake. We wait longer while something else of theirs, or the same picture, is locked or was reported. After that we keep only a note that it was locked, with a code for the account.",
        // NOT LIVE YET (store)
        "What you buy. We keep what you bought, when, and what it cost. If you delete your account, we keep the sale without your name, so the people who made it can be paid.",
      ],
    },
    // NOT LIVE YET (AI checks): this whole part. A line that names more waits for that too.
    checks: {
      title: "How we check what you post",
      text: "Most of what you post shows at once. After that, an AI made by OpenAI may check it for us. We don't tell it who posted it.",
      bullets: [
        "What you write. The AI reads reviews, answers, talks and replies. We take out phone numbers, emails and birth dates that we find. With your words we send which game they're about, and what you were answering.",
        // NOT LIVE YET (AI checks, names and links)
        `Your name, your line and your links. The AI reads them too. For a link, it gets the title and the address, and it doesn't open the link. If you're under ${ADULT_AGE}, we don't send your links.`,
        // NOT LIVE YET (AI checks, pictures)
        `Pictures and banners, and the pictures in your game or in its store. We send a copy without hidden details, like where it was taken. If you're under ${ADULT_AGE}, we don't send it.`,
        // NOT LIVE YET (AI checks, clips)
        `Clips. Soon after you add a clip to a game, the AI looks at still pictures from it, and turns what is said into words. If you're under ${ADULT_AGE}, we don't send it.`,
        // NOT LIVE YET (AI checks, questions to a maker)
        "Questions to a maker, and what the maker writes back. The AI checks these, whatever your age, for two things only: harm to a child, and scams.",
        "If something looks wrong, a person at Ruken looks. We may hide it until then.",
        "When we hide something you wrote, we tell you. We don't always tell you why.",
        "What the AI can't do. It never closes an account, deletes anything or gives a warning. A person decides. It doesn't see everything, so please report what looks wrong.",
        "What is kept. OpenAI keeps what we send for up to 30 days, to stop misuse. It can keep it longer if the law asks, or to protect someone from harm. It doesn't use it to teach its AI. We keep what the AI answered, with a code for the post.",
        // NOT LIVE YET (AI checks, someone in danger)
        "If you may be in danger. If something you post sounds like you may hurt yourself, a person at Ruken may write to you. If we think your life is in danger, we may tell emergency services what we know.",
      ],
    },
    safe: {
      title: "Keeping your account safe",
      bullets: [
        "We count tries from each internet address for a short time, to slow down people who guess passwords.",
        // NOT LIVE YET (old numbers, t3/clear-old-numbers): until then it ends "We keep the number scrambled for this."
        "If someone types the wrong password for a number too many times, we pause sign-in for that number for an hour. We keep the number scrambled for this, and clear it a day after the last wrong try.",
        "When you reset your password, we ask Twilio, the company that sends our texts, if your number has changed owners since you last proved it was yours.",
      ],
    },
    age: {
      title: "Age checks",
      text: `Before your first ${ADULT_AGE}+ game, Didit checks your age with your face, and asks for an ID only if it can't tell. We keep the answer and the day you turn ${ADULT_AGE}, never the picture or ID. For a younger player's feed, Twilio texts a parent to ask for their yes.`,
    },
    texts: {
      title: "Texts",
      bullets: [
        "Twilio sends our texts. We only text codes, notes about your account, and a teen's ask to their parent.",
        "Reply STOP to stop texts, or HELP for help. Message and data rates may apply.",
        "Sign-up is open to phone numbers in the United States and Canada.",
      ],
    },
    membership: {
      title: "Your membership",
      bullets: [
        "Joining is free during the public beta. We don't take a card or payment method, and nothing is sent to a payment company.",
        "We keep your plan, whether your membership is running, and when you joined. Before paid plans start, we'll update this page and ask you to add a payment method before any charge.",
      ],
    },
    play: {
      title: "What you play",
      beat: (seconds: number) => `While you play, your browser tells us every ${seconds} seconds if you're still playing: the tab is showing, the game is on screen, and the game has your keys and taps.`,
      bullets: [
        "Each time you press Play, we keep which game, when, and your account if you're signed in.",
        "This is how we measure play time. Members' play time decides how their money is shared between makers, and which games come first in the feed.",
        "Games run on their own address, apart from Ruken, and never see your sign-in. A game can talk to other websites its maker named, and those websites see your internet address, as any website does.",
        // NOT LIVE YET (store)
        "What a game learns. A game can ask which of its own extras you have. It never gets your name or your account.",
        // NOT LIVE YET (store)
        "Achievements and scores. A game can tell us what you earned, your best scores and your best times. We keep them with your account until you delete it. The maker sees only numbers for all players together, never your name. Your friends can see what you just earned, unless you turn that off in Settings.",
        // NOT LIVE YET (store)
        "What happens in a game. If \"Shows what people like\" is on, a game can tell us when something happens, like when you reach a level. We keep the game, what happened, the day and how many times, with your account. The maker sees only numbers for all players together, never your name.",
        // NOT LIVE YET (store, deleting what games told us)
        "Your choice is for the browser you're using. If you turn \"Shows what people like\" off, we stop there at once. If you're signed in, we also delete everything games told us this way about your account. What you earned and your best scores stay.",
      ],
    },
    feed: {
      title: "Your feed",
      bullets: [
        `If you're ${ADULT_AGE} or older, or a parent said yes, and signed in, you can tell your feed what you want more of and less of: from a game in the feed, from Your feed in your account, or by answering "Good pick?". We keep what you chose, and when.`,
        "You see all of it on Your feed, and you can take any of it off. Start over forgets all of it. Turning off Learn from what I do keeps nothing new, and turning it back on starts fresh.",
        `If you're under ${ADULT_AGE}, your feed doesn't learn from what you do until a parent says yes.`,
        "To ask, you type your first name and a parent's phone number, and we text your parent a link. We keep a scrambled copy of their number, never the number itself, and we don't keep your name. We keep their answer and when they gave it. A yes holds until your parent turns it off.",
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
      text: "Before Ruken opens, you can add games to a list. We keep your list.",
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
      text: "Before Ruken opens, you can ask to playtest a game, and a maker can invite you or send you a link. We keep who asked or was invited to playtest which game, how (an ask, an invite or the link), the maker's answer, and when. A maker's invite links are kept too, old ones included, so an old link still opens the game. All of it is kept until your account, or the maker's, is deleted.",
    },
    makers: {
      title: "If you make games",
      bullets: [
        "Your page: its address, your name, one line about you, your photo, your links and your colours. The same age limits apply as on a member page.",
        "We count visits to your page and taps on your links. We keep the counts, not who.",
        "Your games: the files we copy from your GitHub, your clips, and your answers about each game. Staff notes about each game are kept too.",
        "Your GitHub: which of your GitHub accounts and repositories you let Ruken read. We read the game files you pick from them.",
        "The maker agreement: which version you agreed to, and when.",
        "If you report a maker's page, we keep which page, your reason, any words you wrote, and when. Only staff read the report.",
      ],
    },
    cookies: {
      title: "Cookies and your browser",
      text: "Ruken has no cookies for ads, and none that follow you to other websites. You can change your choices any time on the cookies page.",
    },
    share: {
      title: "Who we share with",
      text: "These companies handle some of your details for us, including Sentry and PostHog only when you choose them.",
      after: "We don't sell what we know about you, and we don't share it for ads.",
      bullets: [
        "Cloudflare runs the website, keeps game files, clips and photos. Its network sees your internet address to bring you each page.",
        "Neon keeps our database.",
        "Didit checks ages.",
        "Twilio sends our texts and checks phone numbers.",
        "Resend sends our few emails.",
        "GitHub, for makers only, lets Ruken read the repositories they pick.",
        "Sentry helps us find errors.",
        "PostHog counts visits in the EU.",
        // NOT LIVE YET (AI checks)
        "OpenAI's AI may check what people post.",
      ],
    },
    errors: {
      title: "Errors and counting",
      text: "Sentry gets error reports only with Finds what breaks on. PostHog counts visits in the EU only with Shows what people like on. Neither starts before you choose. You can use all of Ruken with both off.",
    },
    logs: {
      title: "Logs",
      text: "Cloudflare's network sees your internet address to bring you the page. What we keep about an account is what this page lists above.",
    },
    long: {
      title: "How long we keep it",
      text: "While you have an account, we keep what this page lists. Some of it goes sooner, where this page says so. \"Deleting your account\" says what stays after that.",
    },
    choices: {
      title: "Your choices",
      bullets: [
        "Delete your account: go to You, then \"Delete my account\".",
        "Change your password: go to You, then \"Change password\".",
        "Remove a computer: go to You, then \"Your computers\", then \"Remove\".",
        "Stop texts: reply STOP.",
      ],
    },
    under: {
      title: `Under ${ADULT_AGE}`,
      bullets: [
        `Ruken is for people ${MIN_AGE} and up, or ${MIN_AGE_QUEBEC} and up in Quebec. If you're younger, you can't make an account.`,
        `If you're under ${ADULT_AGE}, or we don't know your age, you don't see games made for adults.`,
        "We keep the same details about you as about anyone else, and your asks for a parent's yes, and nothing more.",
        `If you're under ${ADULT_AGE}, your page is for friends only. Others see just your name, address, counts and Follow. Nobody else, even a friend, sees your picture, banner or links. Only signed-in members can find you in Search, and only by your whole address.`,
        "When you join, we ask you to use a nickname, not your full name.",
      ],
    },
    delete: {
      title: "Deleting your account",
      bullets: [
        `When you delete your account, your membership ends at once. You're signed out everywhere, and every computer you let in is removed. You have ${DELETION_WAIT_DAYS} days to change your mind: just sign in again.`,
        `After ${DELETION_WAIT_DAYS} days, we remove your phone number, email, name and age, where you live, your page, photo and links, your reviews, answers, talks and replies, your GitHub connection and your list of games.`,
        "At the same time, we remove your banner, section choices and What friends see switches. We clear blocks, mutes and restrictions in both directions.",
        "If you made games, the ones that are out stay on Ruken, and Ruken looks after them. The others come off, with their files, clips and pictures.",
        // NOT LIVE YET (deleting an account, leftovers)
        "A new version of a game that still waits for our check goes too.",
        "A few records stay. They name your account by a code, not by your name, phone number or email.",
        "What stays about money and play: your payments, and which games you played and when. We need them to pay the people who made the games.",
        "What stays about your account: the days you joined and left, if we sent you a launch email, and which maker agreement you said yes to.",
        "What stays about what we decided: what we did about your account and why, and what staff wrote about it.",
        // NOT LIVE YET (AI checks)
        "What our AI answered about your posts stays too, with a code for each post.",
        "If you made games: each game's name, what you wrote about it, the GitHub repository it came from, and staff notes about it. A repository's name often holds your GitHub name.",
        "If we closed your account for good, we also keep a scrambled copy of your phone number.",
        // NOT LIVE YET (old numbers, t3/clear-old-numbers): until then "the phone number you left stays on that list. The list has the number"
        "If you asked us to tell you when Ruken opens in your country, we delete the phone number you left if it's your account's. Another number stays on the list until we send it the text. The list has the number and the country, but not whose account it is.",
        "If something you put up could harm a child, we also keep what this page lists under \"Harm to a child\". That has your name and phone number on it.",
        // NOT LIVE YET (words that could harm a child)
        "If someone answers you with words that could harm a child, we keep what you wrote with theirs, without your name.",
        "Twilio keeps its own records under its own rules.",
      ],
    },
    changes: {
      title: "Changes",
      text: "When Ruken changes what it keeps, this page changes too, and so does the date at the top.",
    },
    termsLink: "Read the terms",
    cookiesLink: "Cookies",
    feedLink: "How the feed works",
  },
  storage: {
    consent: { purpose: "Remembers the day and your two choices.", duration: "One year." },
    language: { purpose: "Remembers the language you picked.", duration: "One year." },
    video: { purpose: "Video quality. We keep your choice on this device so clips play the way you picked.", duration: "Until you clear it." },
    session: { purpose: "Keeps you signed in.", duration: `Up to ${sessionDays} days after you last used Ruken, or until you sign out.` },
    staff: {
      purpose: "Staff sign-in. If you work at Ruken, we keep a second sign-in on this device while you use the staff pages.",
      duration: `Up to ${STAFF_SESSION_SECONDS / 3600} hours, or until you sign out.`,
    },
    signup: { purpose: "Keeps your sign-up going while you type the code we texted.", duration: `${pendingMinutes} minutes.` },
    welcome: { purpose: 'Says "Welcome back" once, after you undo deleting your account.', duration: `${WELCOME_BACK_MAX_AGE_SECONDS / 60} minutes.` },
    // NOT LIVE YET (store, deleting what games told us): this row, here and in the list (src/features/pages/legal/cookies.ts)
    owed: { purpose: "Deleting we still owe you. If deleting what games told us didn't finish, we remember to try again.", duration: "Until it's done, or you clear this browser." },
  },
  cookiePage: {
    title: "Cookies",
    short: [
      "Some cookies keep you signed in. Those always stay on.",
      "Others help us see what breaks and what people like. You pick.",
      "No ads, so no ad cookies.",
    ],
    choices: { title: "Your choices" },
    working: { title: "Keeps Ruken working", line: "Signing in, your language and your cookie choices.", always: "Always on" },
    breaks: { title: "Finds what breaks", line: "Tells us when a screen fails, so we can fix it." },
    // NOT LIVE YET (store): until then "Which screens people use, never who you are."
    likes: { title: "Shows what people like", line: "Which screens people use, and what happens in the games you play." },
    use: {
      title: "The cookies we use",
      text: "Ruken uses these cookies to keep things working. You choose whether Sentry finds what breaks and PostHog counts visits in the EU.",
    },
    long: {
      title: "How long they last",
      // NOT LIVE YET (store, deleting what games told us): the last two sentences
      text: "Turning a switch off stops that tool at once and removes what it kept in your browser. Your choices are for this browser. Pick again on another phone or computer. Turning off \"Shows what people like\" while you're signed in also deletes what games told us happened while you played. What you earned and your best scores stay.",
    },
    saved: "Saved",
  },
} as const;
