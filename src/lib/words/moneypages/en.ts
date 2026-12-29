// The pages and server replies that need more than Money and statements.
import { words as money, connection, didntSend, isItYours, nobodyPays, taxFirst, teamMember } from "../money/en.ts";

const starts = "New shares start the month after everyone says yes.";
const feesFirst = "Tax and payment fees come off first.";

export const words = {
  ...money,
  shares: {
    ...money.shares,
    edit: {
      title: "Change shares", line: (studio: string) => `Who gets what from ${studio}'s money. ${starts}`,
      now: (percent: string) => `now ${percent}`, share: (name: string) => `${name}'s share, in percent`,
      add: "Add a person", address: "Their Ruken address", addGo: "Add them", remove: (name: string) => `Take ${name} out`,
      right: "Adds up to 100%", over: (total: number, off: number) => `That's ${total}%. Take ${off} off.`, under: (total: number, more: number) => `That's ${total}%. Add ${more} more.`,
      instead: "You already asked. If you ask again, the new ask takes its place, and everyone else has to answer again.",
      go: "Ask everyone", sending: "Asking", failed: didntSend,
    },
    waiting: {
      title: "Waiting for everyone", yes: "Yes", none: "Waiting", no: "Said no",
      refused: (name: string) => `${name} said no, so the old shares stay. Talk to ${name}, then ask again.`, back: "Take it back", again: "Ask again",
      // Until the person who said no can be asked again.
      wait: (names: string, day: string) => `${names} said no, so the old shares stay. You can ask again on ${day}.`,
      againLine: "If you ask again, everyone else has to answer again.",
    },
    wrong: {
      whole: "Use whole numbers from 1 to 100.", nobody: "You can't add that person. Check the address.", oneOf: "You can't add one of them. Check the addresses.", sum: "The shares have to add up to 100%.", twice: "They're already on the list.",
      full: (most: number) => `Up to ${most} people can share a studio's money.`, same: "These are the shares now. Change one first.",
      open: "Something changed with your last ask. Look at it first.", many: "You've changed shares a lot this hour. Wait a little, then try again.",
      wait: (names: string, day: string) => `${names} said no. You can ask again on ${day}.`,
      today: (names: string) => `You already asked ${names} today. You can ask again tomorrow.`,
      fresh: (most: number) => `You can ask ${most} new people a day. Take someone out, or ask tomorrow.`,
      leaving: "Someone who shares is closing their account, so the shares can't change yet. Try again in two weeks.",
      pool: "You're asking everyone about the creator pool right now. Wait for their answers, or take that back first.",
      over: "This ask is over, so your answer can't change.", changed: "Someone just changed their answer. Look again before you ask again.",
    },
  },
  // One ask, as each person in it reads it. Some have never made a game. `today` shows while nobody can be paid.
  answer: {
    title: (name: string) => `${name} wants to change shares`, line: (studio: string) => `This changes who gets a share of ${studio}'s money. The new shares start the month after everyone says yes. Until then, nothing changes.`,
    what: (studio: string) => `${studio} makes games on Ruken. A share is your part of the money those games make.`,
    // The names of the list, and how a row is read out. Once the new shares count, or newer ones do, the first of the two isn't "now".
    list: "Shares now and after", listPast: "Shares before and after",
    from: (before: string, after: string) => `${before} → ${after}`, same: (percent: string) => `${percent}, the same`,
    fromSaid: (before: string, after: string) => `now ${before}, then ${after}`, fromSaidPast: (before: string, after: string) => `before ${before}, then ${after}`,
    today: nobodyPays, lose: "You won't have a share any more.",
    // Nobody can say yes to it, or ask again, until that person keeps their account after all.
    ...money.answer,
    yes: "Yes, that's fine", no: "No, keep it as it is", sending: "Sending", failed: didntSend,
    saidYes: (names: string) => `You said yes. Waiting for ${names}.`, saidNo: (name: string) => `You said no. The old shares stay, and ${name} sees your answer.`,
    change: "Change my answer", agreed: (day: string) => `Everyone said yes. These shares start on ${day}.`,
    replaced: "Newer shares took the place of these.",
    // For everyone in it, whoever took it back. It also ends when someone in it closes their account, and then their share can change.
    gone: "This ask is over. It changed nothing.",
  },
  add: {
    title: "Where should we pay you?", done: "Where we pay you", bank: "A bank", wallet: "A USDC wallet",
    bankLine: "Coinflow does the paying and keeps your bank details. We keep the last 4 numbers and your bank's country.", form: "Coinflow's form for your bank",
    // The bank's numbers are typed on Coinflow's own page, which opens inside ours.
    formLine: "You type your bank details in Coinflow's form. It checks who you are there too.", open: "Open Coinflow's form", opening: "Opening", close: "Close the form", noPad: "You can't use a gamepad in this form. Use touch, a mouse or a keyboard.", down: "Coinflow's form didn't load. " + connection,
    checking: "Coinflow is checking", unfinished: "Coinflow's form isn't finished, so no bank was saved. Open it again when you're ready.",
    // The form was finished, and then Coinflow couldn't be asked which bank it was.
    notSaved: "We couldn't reach Coinflow, so your bank isn't saved yet. Try again.",
    // The form gave a bank that a pay couldn't get to. Only the press uses it again.
    refused: "That bank said no last time. Add another one, or try it again.", tryAgain: "Try this bank again",
    walletRefused: "A pay didn't get to this wallet last time. Add another one, or try it again.", tryWallet: "Try this wallet again",
    // The form gave a bank from before, and they chose another way after it.
    older: (end: string) => `You had the bank ending ${end} before. Do you want us to pay there again?`, useIt: "Use this bank",
    ...money.add,
    walletLine: "We keep this address so we can pay you. The people at Ruken who run payday see only the end of it.",
    usdc: "USDC is digital money. 1 USDC is made to be worth 1 US dollar.",
    twice: "Check it twice. Money sent to a wrong address can't come back.", network: (network: string) => `It has to be a USDC wallet on ${network}.`,
    address: "Your USDC wallet address", walletWrong: "That wallet address doesn't look right. Check it, then try again.",
    yours: isItYours, yes: "Yes, that's mine", no: "No, change it",
    saved: "Saved", bankFrom: (day: string, end: string) => `From ${day} we pay to the bank ending ${end}.`, walletFrom: (day: string, end: string) => `From ${day} we pay to the wallet ending ${end}.`,
    bankTax: (end: string) => `Your share goes to the bank ending ${end} once the tax form is in.`, walletTax: (end: string) => `Your share goes to the wallet ending ${end} once the tax form is in.`,
    told: "We told you in your Studio inbox too.", finish: "Done", later: "Later",
  },
  // Before a way to be paid is saved.
  sure: {
    title: "Is it you?", line: "This changes where your money goes, so we check first.", formLine: "This form says who gets paid, so we check first.", yoursLine: "Your yes lets us pay to this wallet, so we check first.", password: "Your password", code: (end: string) => `The 6 numbers we texted to the phone ending in ${end}`,
    // A phone number that may have a new owner gets no code. It goes to the email they pay with, or nowhere.
    emailCode: "The 6 numbers we sent to your email", sent: "We sent your code.", sentAgain: "We sent a new code. Use the newest one.", unsent: "We can't text you a code right now. Use your password.",
    empty: "Type your password first.", emptyCode: "Type all 6 numbers first.", checking: "Checking", failed: "That didn't work. " + connection,
    wrongPassword: "That's not your password. Try again.", wrongCode: "Those numbers don't match. Try again.", text: "Text me a code instead", texting: "Texting you", usePassword: "Use my password instead",
    noText: "We couldn't text you. Try again, or use your password.", many: "Too many tries. Wait a little, then try again.", old: "That took a while, so we have to check again.", go: "Go on",
  },
  tax: {
    title: "Tax form", line: "The law says we need this before we pay you.", short: taxFirst, where: "Where do you pay tax?", us: "The United States", other: "Somewhere else",
    open: "Open the form", form: "The tax form", safe: "Ruken never sees your tax number.", said: "Where you said you pay tax",
    // The form came back, and nobody has said yet that it is done. Also when the company couldn't be asked.
    notDone: "We haven't heard that the form is done. If you sent it, come back a little later. If you didn't, open it again.", down: "The form didn't load. " + connection,
    ...money.tax, doneLine: "If anything changed, change it here.", change: "Change", keep: "Keep it as it is",
    // A form that was opened to change a done one, and then closed or sent. Nobody tells Ruken which.
    kept: "If you didn't send the new form, the old one stays.",
    goesOn: "Your pay doesn't stop while a changed form is checked.",
  },
  // On the join page, from one maker's link.
  join: {
    from: (maker: string) => `You're joining from ${maker}'s link.`,
    line: (maker: string) => `Once you pay for a membership, half of what you add to the makers' pool goes to ${maker} for 12 months. It costs you nothing extra.`,
  },
  // Open to anyone. It never holds an amount.
  split: {
    title: (studio: string) => `How ${studio}'s money is shared`, address: (handle: string) => `ruken.io/@${handle}/money`,
    line: (address: string) => `Anyone can see this page at ${address}. Every studio with a game out and its own page up has one. It shows shares, never amounts.`,
    pool: (part: string) => `First, ${part} goes to the creator pool, for creators whose fan clips and streams bring players. What's left is shared:`,
    // While the maker is under 18.
    lineFriends: (studio: string, address: string) => `For now, only ${studio}'s friends can see this page at ${address}. Every studio with a game out and its own page up has one. It shows shares, never amounts.`,
    today: `${nobodyPays} This is how it works from launch.`,
    extra: "When you buy an extra", fees: feesFirst, ruken: "Ruken",
    play: "When members play", playLine: "Half of every membership, after tax and payment fees, goes into the makers' pool. Each member's part goes to the games they played, by how long they played each one.",
    fan: "A studio that brings someone new to Ruken gets half of what that member adds to the pool, for 12 months.",
    inside: (studio: string) => `Inside ${studio}`, member: teamMember,
  },
  inbox: {
    pool: (name: string) => `${name} wants to change the creator pool`,
    earned: (month: string) => `Your creator pay for ${month}`,
    final: (month: string) => `Your ${month} statement is final`, made: (studio: string, amount: string) => `${studio} · ${amount}`,
    paid: (amount: string) => `We sent you ${amount}`, paidBank: (end: string) => `To your bank, ending ${end}. It can take your bank a while to show it.`, paidWallet: (end: string) => `To your USDC wallet, ending ${end}`,
    bankNo: "Your bank said no", walletNo: "Your pay didn't get to your wallet", noLine: (amount: string) => `Your ${amount} is safe with us. Fix it, and it goes on the next payday you can be paid on.`, noNext: "Fix it, so your next pay can get to you.", fix: "Fix it",
    changed: "Where we pay you changed", changedBank: (end: string) => `Now the bank ending ${end}. Not you? Change your password now, then check where your money goes.`, changedWallet: (end: string) => `Now the wallet ending ${end}. Not you? Change your password now, then check where your money goes.`,
    confirm: isItYours, confirmLine: "We send nothing there until you say yes.", tax: "Your tax form needs fixing", taxLine: "We can't pay you until it's right.",
    held: (amount: string) => `${amount} waits while we look`, heldPaid: (amount: string) => `We looked. ${amount} is back in what you're owed`, heldFake: (amount: string) => `We looked. ${amount} went back to the makers' pool`,
    shares: (name: string) => `${name} wants to change shares`, sharesLine: "Everyone has to say yes", look: "Look at it",
    agreed: "Everyone said yes to the new shares", agreedLine: (studio: string, day: string) => `${studio} · from ${day}`,
    answer: "Ruken answered your money question", about: (month: string, line: string) => `${month} statement · ${line}`,
  },
  /** A computer someone lets use their Ruken: on the page where they say yes, and what an older one is told. */
  computer: {
    reads: "It can see what you earn too.",
    again: "This computer can't see your money yet. Type npx @ruken/cli sign-in and press Yes, so it can.",
  },
  /** On the delete card, for someone who is owed money or has earned some that isn't final. Never while nobody can be paid.
   *  `money` and `cant` promise no pay: for an account on hold, held money, a debt, and a check that failed. */
  leaving: {
    owed: (amount: string) => `We owe you ${amount}. We pay it first, then delete your account.`, earned: "You earned money we haven't paid yet. We pay it first, then delete your account.",
    after: (day: string) => `You can change your mind before ${day}. After that, your saves, reviews and anything you bought are gone for good.`, noWay: "Add a way to be paid first, or we can't pay you.", add: "Add a way to be paid",
    ifNo: "If your bank says no after that, we can't pay you.", ifWalletNo: "If your wallet's address is wrong, we can't pay you.",
    taxFirst: "Do your tax form first, or we can't pay you.", tax: "Open the tax form",
    yoursFirst: "Say your wallet is yours first, or we can't pay you.", yours: "Look at your wallet",
    checkFirst: "Coinflow has to check who you are first, or we can't pay you.", check: "Open Coinflow's form",
    // Once they have asked, only an account they keep can do any of the four.
    keepFirst: "To do that, keep your account.",
    checking: "Coinflow is checking who you are. If the check passes, we pay you first, then delete your account.",
    // The account goes then, paid or not: nothing keeps it longer.
    wait: (days: number) => `Paying you can take up to ${days} more days. After that your account goes, even if we couldn't pay you.`,
    // For someone who is promised no pay, whose account still stays a while: for the people who share, for money we look at, or for a last pay that is on its way.
    late: (days: number) => `Deleting your account can take up to ${days} more days.`,
    money: "There's money here that we haven't paid you.",
    cant: "We can't pay you right now. If you delete your account, you may not get this money.",
    young: "We can't pay you before you're 18. If you delete your account, we can't pay you later.",
    sharers: "People who share your studio's money stop earning from it then too.",
  },
  // The page that stands in for Coinflow's form where the money is pretend. Real makers never see it.
  testForm: {
    title: "Test form", line: "This stands in for Coinflow while the money is pretend. Don't type a real bank.",
    end: "The last 4 numbers of a made-up bank", story: "What happens to a pay", stories: { fine: "It gets there", refused: "The bank says no", "back-late": "It comes back later" },
    check: "The ID check", checks: { passed: "Passed", waiting: "Still checking", failed: "Didn't pass" },
    save: "Save the bank", only: "Send the ID check only", leave: "Leave the form", wrong: "Type 4 numbers.",
    taxLine: "This stands in for the tax form while the money is pretend. Don't type a real tax number.", tax: "What happens to the form", taxes: { done: "It's done", fix: "It needs fixing" }, send: "Send the form",
  },
};
