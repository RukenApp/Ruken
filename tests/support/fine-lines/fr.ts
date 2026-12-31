import type { Fine } from "../fine-lines.ts";

const same = (why: string) => ({ "left in English": why });
const word = same("the same word in French");
const brand = same("a name, which stays as it is");
const command = same("what a person types in a terminal");
const swallowed = {
  "leaves out npx @ruken/cli":
    "the command itself is there: the test takes the English words after it for a part of it",
};

export const fine: Fine = {
  "inbox:care.canada": {
    "leaves out CONNECT": "Jeunesse, J'écoute answers in French to the word PARLER (jeunessejecoute.ca, 2026-12-29)",
  },
  "public:menu.contact": word,
  "site:foot.contact": word,
  "contact:kinds.private-picture.young": {
    "has English in it: message Take It Down": "message is French, and Take It Down is a service's name",
  },
  "joining:total": word,
  ":buy.total": word,
  ":gettingIn.province": word,
  ":chat.label": word,
  ":cookies.title": word,
  ":viewer.pause": word,
  ":pad.jobs.game": same('"Menu" is the French word for a game\'s menu too'),
  ":cardForm.applePay": brand,
  ":cardForm.googlePay": brand,
  ":song.from": brand,
  "public:menu.open": word,
  "public:menu.cookies": word,
  "people:moves.title": word,
  "site:foot.cookies": word,
  "editions:page.back": word,
  "history:seen.secret": word,
  "selling:achievements.rows.secret": word,
  "selling:achievements.rows.code": word,
  "profiles:makerPage.sites.google": brand,
  "profiles:makerPage.sites.epic": brand,
  "profiles:pageEditor.rooms.sections": word,
  "profiles:pageEditor.rooms.photo": word,
  "profiles:pageEditor.theme": same("Wada is the name of the person whose book the colours come from"),
  "you:duration": word,
  "reviews:time": word,
  "numbers:sheet.minutes": word,
  "store:tile.all": word,
  "store:own.count": word,
  "people:follows.followers": same("the usual French word for them, as on Instagram"),
  "people:follows.counted.followers": same("the usual French word for them, as on Instagram"),
  "helpers:page.set.signIn": command,
  "help:engines.command": command,
  "studios:cli.ownStudio": swallowed,
  "studios:cli.noStudio": swallowed,
  "studios:cli.noInvite": swallowed,
  "maker:rooms.minutes": same('"min" is short for minutes in French too'),
  "maker:look.jobs.0": word,
  "maker:look.fonts.young": brand,
  "maker:questions.times.3": { number: "17 h is how French says 5 PM" },
  "maker:questions.times.4": { number: "20 h is how French says 8 PM" },
  "maker:checks.noReview": { "word list's word": '"review" is the check of a game here, not a player\'s review' },
  "maker:checks.action": { "has English in it": "the words a person has to type as they are" },
  "maker:checks.seen": { "has English in it": "the JSON a person has to send as it is" },
  "makerpages:paid.asked": word,
  "company:press.facts.first.text": brand,
  "company:press.logo": word,
  "gamelanguages:english.name": same("a language is named as it calls itself"),
  "help:answers.unreal.lines.1": { "has English in it": "the names of Unreal's own menus" },
  "help:engines.fix.unity.0": {
    "has English in it": "the name of Unity's own setting",
    "word list's word": "Player Settings is the name of a Unity menu",
  },
  "legal:terms.contactLink": word,
  "legal:privacy.contactLink": word,
  "legal:privacy.cookiesLink": word,
  "legal:storage.signup.duration": word,
  "legal:storage.welcome.duration": word,
  "legal:cookiePage.title": word,
};
