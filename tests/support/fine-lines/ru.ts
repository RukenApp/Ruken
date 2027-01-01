import type { Fine } from "../fine-lines.ts";

const brand = "The name of a company's own product, which Russian leaves in Latin letters";
const menu = "Export, Web and Shipping are what the engine's own menu says";
const typed = "It is typed as it stands: a key or a value of the staff command";
const address = "It is the end of the page's address, which is the same in every language";
const example = "It is an example of an address or a folder, typed in Latin letters";
const value = "It is what the game's code is handed, written as in the code";
const command =
  "The command is kept whole, npx @ruken/cli studios or invites: the English words after it are the sentence";

export const fine: Fine = {
  "paying:cardForm.applePay": { "left in English": brand },
  "paying:cardForm.googlePay": { "left in English": brand },
  ":play.wishlisted": {
    "word list's word": "«В желаемом» is short for «В списке желаний», which doesn't fit the button on a small phone",
  },
  ":song.from": { "left in English": brand },
  "helpers:page.set.signIn": { "left in English": "The whole line is the command people type" },
  "helpers:page.script": { "RUKEN, KEY": "RUKEN_KEY is the name of the setting people type" },
  "helpers:cli.role": { "role, edit, numbers": "--role edit and --role numbers are typed as they stand" },
  "helpers:cli.noKey": { "ruken, keys": "ruken keys is the command people type" },
  "studios:invite.example": { "English in it: leo": "leo is the same example address as in ruken.io/@leo beside it" },
  "studios:cli.ownStudio": { "npx @ruken/cli studios to see": command },
  "studios:cli.noStudio": { "npx @ruken/cli studios to see": command },
  "studios:cli.noInvite": { "npx @ruken/cli invites to see": command },
  "messages:onList.body": {
    "has English in it: feed": "It is the end of the page's address, /feed",
    "word list's word for \\bfeeds": "It is the end of the page's address, /feed",
  },
  "messages:letIn.body": { "English in it: sign": address },
  "messages:deleting.body": { "English in it: sign": address },
  "messages:already.body": { "English in it: sign": address },
  "messages:passwordChanged.body": { "forgot, password": address },
  "messages:newSignIn.body": { "forgot, password": address },
  "messages:signInPaused.body": { "forgot, password": address },
  "maker:checks.noReview": {
    "word for \\breviews?\\b": "Here review is the check by staff, which is проверка. A player's review is отзыв",
  },
  "maker:checks.action": { "English in it": typed },
  "maker:checks.game": { "English in it": typed },
  "maker:checks.wrong": { "English in it": typed },
  "maker:checks.seen": { "English in it": typed },
  "maker:look.fonts.young": { "left in English": "Young Serif is the font's own name" },
  "maker:gameFiles.lfs": { "English in it: Hub": "It is GitHub, which the test cuts after Git" },
  "maker:gameFiles.slash": {
    "English in it: qoell": "It is the path the line is handed, without its first letter as in English",
  },
  "maker:questions.hints.godot": { "Export, Web": menu },
  "maker:questions.hints.unreal": { Shipping: menu },
  "maker:questions.hints.unity": { "English in it: Web": menu },
  "maker:questions.hosts": { "api, example, com": example },
  "maker:questions.folder": { "web, build": example },
  "profiles:makerPage.https": { "English in it: https": "It is the start of an address, typed as it stands" },
  "profiles:makerPage.sites.google": { "left in English": brand },
  "profiles:makerPage.sites.apple": { "left in English": brand },
  "profiles:makerPage.sites.epic": { "left in English": brand },
  "selling:wrong.noCode": { "frog, island": "It is an example of a code, which can only have Latin letters" },
  "selling:wrong.noChange": { take: "--take-off is typed as it stands" },
  "selling:kit.lines.owns": { "true, false": value },
  "selling:kit.lines.onpause": { "paused, true": value },
  "selling:kit.lines.onmute": { "muted, true": value },
  "money:statement.file.name": {
    "left in English": "It is a file's name, in Latin letters so that every computer can open it",
  },
  "moneypages:statement.file.name": {
    "left in English": "It is a file's name, in Latin letters so that every computer can open it",
  },
  "numbers:sheet.name": {
    "left in English": "It is a file's name, in Latin letters so that every computer can open it",
  },
  "company:press.facts.first.text": { "left in English": "Floor Fifty is the name of a game" },
  "help:answers.terminal.lines.0": { "has English in it": "nodejs.org is an address" },
  "help:answers.mblack.lines.2": { "English in it": "/game.js is an example of a file's name" },
  "help:answers.web-game.lines.0": { "English in it": "npm run build is typed as it stands" },
  "help:answers.web-game.lines.1": { "English in it": "dist is a folder's name" },
  "help:answers.web-game.lines.2": { "English in it": "vite.config.js and base are a file's name and code" },
  "help:answers.godot.lines.0": { "English in it": "Project, Export and Web are what Godot's own menu says" },
  "help:answers.unity.lines.0": { "English in it": "File is what Unity's own menu says" },
  "help:answers.unity.lines.2": { "English in it": "TemplateData is a folder's name" },
  "help:answers.bevy.lines.2": { "English in it": "target/bevy_web is a folder's name" },
  "help:answers.unreal.lines.1": {
    "English in it": "Blueprints, Tools and New C++ Class are what Unreal's own menus say",
  },
  "help:answers.unreal.lines.2": { "English in it": "Shipping is what Unreal's own menu says" },
  "help:answers.unreal.lines.4": { "English in it": "Wasm-Debug is a folder's name" },
  "help:engines.ship.0": { "English in it": "GitHub Desktop is the name of an app" },
  "help:engines.fix.web-game.0": { "English in it": "game.js is an example of a file's name" },
  "help:engines.fix.godot.1": { "English in it": "Compatibility is what Godot's own settings say" },
  "help:engines.fix.unity.1": { "English in it": "Build is a folder's name" },
  "help:engines.fix.gamemaker.1": { "English in it": "show_message is code" },
  "help:engines.fix.bevy.0": { "English in it": "--bundle is typed as it stands, and assets is a folder's name" },
  "help:engines.fix.unreal.1": { "English in it": "Maps & Modes is what Unreal's own settings say" },
  "help:prompt": { "English in it": "game.js is an example of a file's name, and ruken.io/make is an address" },
  "help:github.3": { "English in it": "Commit changes is what GitHub's own button says" },
  "help:setup.2": { "English in it": "Web is what the menu of a game-making tool says" },
  "help:setup.3": { "English in it": "web/build is an example of a folder's name" },
  "help:recording.1.devices.0.lines.4": {
    "English in it": "Captures is the folder's name on the disk, and some copies of Windows show it so",
  },
  "help:recording.1.devices.1.lines.1": { "English in it": "Command is what the key on a Mac says" },
  "help:engines.fix.unity.0": {
    "native, multithreading": "It is what Unity's own settings say",
    "word for \\bplayers?\\b": "Player Settings is a page in Unity, not a player of a game",
  },
  "help:engines.command": { "left in English": "It is a command people type as it stands" },
};
