// Every word a maker, or anyone who shares a studio's money, reads about it (spec 2026-12-22 slice 10): Money, a statement,
// shares, how you're paid, Bring a fan, the public split page, and the money lines on the Studio's home, its inbox, the Store
// room, Numbers and the delete card. The staff's are in ../moneydesk. Each starts from what studio.html draws.
// Amounts, days, months, percents and names come in already written for the person's language.
const connection = "Check your Wi-Fi or data, then try again.";
const didntSend = "It didn't send. " + connection;
const didntSave = "It didn't save. " + connection;
const retry = "Try again";
const oldStay = "Until everyone says yes, the old shares stay.";
const starts = "New shares start the month after everyone says yes.";
const teamMember = "A team member";
// Only while payouts are on: in the free beta nothing shows up.
const showsHere = "When members buy your extras or play your games, the money shows up here.";
// The same words as How makers are paid, in ../makerpages. True while nobody pays.
const nobodyPays = "Nobody pays yet: Ruken is free in the public beta.";
const feesFirst = "Tax and payment fees come off first.";
const isItYours = "Is this wallet yours?";
const taxFirst = "We need it before we can pay you.";
// Once a payday is over and it still wasn't sent, on Money and in a statement. No day is in it: nobody can promise one.
const paydayLate = "Payday is late. Your money is safe, and we'll tell you when it's sent.";
const some = (n: number, one: string, more: string) => n === 1 ? `1 ${one}` : `${n.toLocaleString("en-US")} ${more}`;
const fans = (n: number) => some(n, "fan", "fans");

export const words = {
  locale: "en",
  /** What every amount is in, as Intl calls it. The same in every language. */
  currency: "USD",
  title: "Money", back: "Back to Money", studio: "Back to Studio", connection, retry, failed: "Your money didn't load", loading: "Loading",
  limited: "You've done that a lot. Wait a little, then try again.", missing: "This isn't here.",
  page: {
    // "From" the 10th and the 15th: people at Ruken press the buttons, and no day is promised that depends on them.
    line: (least: string) => `Statements are final from the 10th. We pay from the 15th, once you're owed ${least}. Only you, people with a share and the people at Ruken who need it see this.`,
    // For someone under 18, whom nobody pays yet, so it promises no payday.
    young: "Statements are final from the 10th. Only you, people with a share and the people at Ruken who need it see this.",
    // While nobody can pay or be paid. Nothing here speaks of a bank, a wallet or a tax form, because none can be added.
    off: (least: string) => `${nobodyPays} From launch, statements are final from the 10th, and we pay from the 15th, once you're owed ${least}. Only you, people with a share and the people at Ruken who need it see this.`,
    // While payouts are off, `pay.off` says it instead.
    none: "No money yet", noneLine: showsHere, noneBank: "Add a bank now, so it's ready.",
    paused: "Payday is paused. Your money is safe.",
    late: (month: string) => `${month}'s statement is late. Your money is safe, and we'll tell you when it's final.`,
    overdue: paydayLate,
    // One that isn't as it was written. For the owner to read.
    missing: (n: number) => n === 1 ? "One of your statements isn't here. Something is wrong with it, and we're looking into it." : `${n} of your statements aren't here. Something is wrong with them, and we're looking into it.`,
    moved: (day: string) => `Banks are closed on the 15th, so we pay from ${day}.`,
    // The three tiles.
    coming: (day: string) => `Coming from ${day}`, paid: (day: string) => `Paid on ${day}`, waiting: "Waiting", sent: "On its way",
    soFar: (month: string) => `${month} so far`, final: (day: string) => `Final from ${day}`, poolLater: "The makers' pool is added from the 10th.",
    // Once a 10th has passed and its month still isn't final.
    poolLate: "The makers' pool is added when a month's statement is final.",
    year: (studio: string) => `${studio} this year`, upTo: (month: string) => `Up to ${month}`,
    open: (studio: string) => `Anyone can see how ${studio}'s money is shared, but never how much.`, openGo: "See that page",
    // While the maker is under 18.
    openFriends: (studio: string) => `For now, only ${studio}'s friends can see how its money is shared, but never how much.`,
  },
  /** One card on top, and only the person themselves and staff ever see it. The keys are what `payState()` answers. */
  pay: {
    // `page.off` stands above it and says that nobody pays yet.
    off: { title: "No money yet", line: "From launch, you earn when members buy your extras or play your games." },
    suspended: { title: "Your money waits", line: "We don't pay while your account is paused. Your money is safe." },
    "in-flight": { title: "We're asking Coinflow about your last pay.", line: "We don't know yet if it went through. The rest of your money waits until we do." },
    owes: { title: "Nothing to pay you yet", line: (amount: string) => `${amount} comes off what you earn next. You don't have to send us anything.` },
    nothing: { title: "No money yet", line: showsHere },
    "under-18": { title: "Your money is safe.", line: "We can't pay people under 18 yet." },
    "no-way": { title: "You haven't added a bank yet", line: "Your share waits until you do. A bank or a USDC wallet both work.", go: "Add a bank" },
    "bank-no": {
      bank: (day: string) => `Your bank said no to the ${day} pay.`,
      bankLine: (amount: string) => `Your ${amount} is safe with us. Check your bank. Once it's fixed, we send it on the next payday you can be paid on.`,
      wallet: (day: string) => `The ${day} pay didn't get to your wallet.`,
      walletLine: (amount: string) => `Your ${amount} is safe with us. Check your wallet's address. Once it's fixed, we send it on the next payday you can be paid on.`,
      go: "Fix it",
    },
    confirm: {
      title: isItYours, line: "You changed where your money goes, so we check with you first. Your money waits until you say yes.", go: "Look at it",
      firstLine: "You added a wallet, so we check with you first. Your money waits until you say yes.",
    },
    checking: { title: "Coinflow is checking", line: "Coinflow checks who you are before your first pay. Your money waits, and it's safe." },
    "check-no": {
      title: "Coinflow couldn't check who you are", line: "Open Coinflow's form and try again. Your money waits, and it's safe.", go: retry,
      // Never checked yet.
      first: "One more thing: Coinflow checks who you are", firstLine: "It has to do that before your first pay. Your money waits, and it's safe.", firstGo: "Open the form",
      // The form was finished, and then Coinflow couldn't be asked what came of it.
      unasked: { title: "We couldn't reach Coinflow yet", line: "So we don't know yet how your check went. Your money waits, and it's safe.", go: retry },
    },
    tax: {
      title: "One more thing: the tax form", line: taxFirst, go: "Fill it in",
      fix: "Your tax form needs fixing", fixLine: "Something on it isn't right. Your money waits until it's fixed.", fixGo: "Fix it",
    },
    // Nothing worked before the 10th, so this payday pays them nothing. `small` is the title for someone owed less than we pay out.
    "next-time": {
      title: (next: string) => `You're paid from ${next}`, small: (next: string) => `Your next payday is ${next}`,
      // While payday is paused or a statement is late, so no day is sure.
      unsure: "Your money waits",
      line: (day: string) => `Your bank or wallet came too late for ${day}. Your money is safe.`,
    },
    small: { title: (least: string) => `Paid once you're owed ${least}`, line: (amount: string) => `You're owed ${amount} so far. It waits here until then.` },
    "pay-no": { title: "Coinflow said no to your pay twice", line: "Your money is safe with us. Someone at Ruken asks Coinflow why, and we try again on the next payday." },
    ready: { title: (day: string) => `Coming from ${day}`, line: "You don't have to do anything." },
  },
  /** All that others in a split are told about someone. Why, when it isn't a missing bank or wallet, is nobody else's to know. */
  others: { noWay: (name: string) => `waits until ${name} adds a bank or wallet`, waits: (name: string) => `${name}'s share waits` },
  // Money held while a person at Ruken looks. That person picks one of these reasons, and writes nothing to them: the keys are `HOLD_REASONS`. Unit I4's, for the owner to read.
  held: {
    title: (amount: string) => `${amount} waits while we look`, why: (reason: string) => `Why: ${reason}`,
    reasons: { plays: "We're checking this month's plays.", studio: "We're checking something about this studio.", check: "We check some payouts by hand. This is one of them." },
    line: "If it's fine, it goes back to what you're owed. If the plays were fake, it goes back to the makers' pool.",
    creator: "This is creator pay. If the plays were real, the money goes back to what you're owed.",
    creatorFake: (amount: string) => `We looked, and the plays weren't real. You don't earn this ${amount} for them.`,
    paid: (amount: string) => `We looked, and it's fine. ${amount} is back in what you're owed.`,
    fake: (amount: string) => `We looked, and the plays weren't real. ${amount} went back to the makers' pool.`,
  },
  earned: {
    title: "What you earned", back: "Back to What you earned", home: "Back to Creator studio", total: "What you made",
    line: "Makers who turn on a creator pool pay you when your fan clips and streams bring them players.",
    year: "Paid this year", payments: (n: number) => some(n, "payment", "payments"), all: "For everything you do on Ruken",
    atLeast: (n: number) => n.toLocaleString("en-US") + " or more players",
    from: (month: string) => "Where " + month + "'s money came from",
    clips: "fan clips", streams: "streams", brought: (players: string) => players + " brought",
    "players-back": (players: string) => players + " got their money back",
    "players-again": (players: string) => players + "' payments came back after all",
    waits: (amount: string) => amount + " waits because new players can still take their money back.",
    held: "Held money", studio: "Studio",
  },
  statements: {
    title: "Statements", none: "No statements yet", older: "Older months", open: "Open", openOne: (month: string) => `Open ${month}`, openOf: (month: string, studio: string) => `Open ${month} of ${studio}`,
    final: (month: string) => `${month} · final`, paid: (month: string, day: string) => `${month} · paid ${day}`, waits: (month: string) => `${month} · your share waits`, part: (month: string) => `${month} · part of your share waits`,
    fake: (month: string) => `${month} · money went back to the makers' pool`,
  },
  statement: {
    /** The browser's title for one. */
    tab: (month: string, studio: string) => `${month} · ${studio}`,
    final: (day: string) => `Final on ${day}.`, coming: (day: string) => `Coming from ${day}.`, paid: (day: string) => `Paid on ${day}.`, overdue: paydayLate,
    made: (studio: string) => `What ${studio} made`, total: (studio: string) => `${studio}'s money`, shared: "Shared out",
    /** The keys are the first part of a line's key. */
    lines: {
      sales: (n: number) => `Extras sold · ${some(n, "sale", "sales")}`, fees: "Tax and payment fees", ruken: (percent: string) => `Ruken keeps ${percent}`,
      pool: (hours: number) => `Makers' pool · from members who played ${some(hours, "hour", "hours")}`, fans: (n: number) => `Bring a fan · ${fans(n)}`,
      "fan-back": "A fan got their money back", dispute: "Taken back by a card company", "dispute-back": "A card company gave it back",
      fix: (month: string) => `A fix to ${month}`,
      creators: (part: string, made: string) => `Creator pool · up to ${part} of what your games made (${made})`,
      "creators-back": "Creator pool adjustment",
    },
    /** What a line says when it's opened. A fix says the reason staff wrote. */
    more: {
      fees: "What it costs to take each payment, and any tax in it.", ruken: "This is counted after tax and payment fees.",
      pool: "Each member's part goes to the games they played, by their own hours. Money from members who played nothing is shared by everyone's hours.",
      fans: "Half of what each fan you brought adds to the makers' pool.",
      creators: "Each game's part goes to the creators who brought players to that game.",
      "creators-back": "A change to creator pay from an earlier month.",
      "fan-back": "Your part of that payment goes back too.", dispute: "The person who paid asked their bank for the money back, and got it. Your part goes back too.",
      "dispute-back": "The bank changed its answer, so your part is yours again.",
    },
    person: (name: string, percent: string) => `${name} · ${percent}`, you: (name: string) => `You (${name})`, left: "Someone who left", waits: "your share waits", part: "part of your share waits",
    toBank: (end: string) => `cash to your bank, ending ${end}`, toWallet: (end: string) => `USDC to your wallet, ending ${end}`,
    paidBank: (end: string) => `paid to your bank, ending ${end}`, paidWallet: (end: string) => `paid to your wallet, ending ${end}`,
    below: "This month is below zero, so it comes off what comes in later. Nobody has to send us money.",
    failed: "This statement didn't load",
    save: "Save as a file", saving: "Saving", saveFailed: didntSave,
    file: { name: (month: string) => `ruken-money-${month}.csv`, columns: { line: "Line", game: "Game", amount: "US dollars", why: "Why" } },
  },
  // A question about one line, or about held money.
  ask: {
    go: "Ask", title: "Ask about this line", held: "Ask about this money", heldMoney: "Held money", label: "Your question", hint: "Type your question", about: (line: string) => `Ask about ${line}`, yours: (question: string) => `You asked: ${question}`,
    line: "A person at Ruken answers in your Studio inbox.", send: "Send", sending: "Sending", failed: didntSend,
    sent: "Sent. A person answers in your Studio inbox.", asked: "Asked · waiting for an answer", answered: (when: string) => `Ruken answered · ${when}`,
    empty: "Type your question first.", long: (most: number) => `Keep it to ${most} letters.`,
    many: (most: number) => `You can ask ${most} questions a day. Ask this one tomorrow.`, late: (days: number) => `You can ask for ${days} days after a statement is final. That time is over.`,
    /** In the terminal, where each line has a number. */ which: (last: number) => `Pick a line from 1 to ${last}.`,
  },
  pool: {
    line: "Pay the creators whose fan clips and streams bring players to your games.",
    part: (percent: string) => `${percent} of what your games make`, change: "Change creator pool",
    how: "How much of what your games make", save: "Save", ask: "Ask everyone",
    needs: "Everyone who shares the money has to say yes first.",
    sharesAsked: "You're asking everyone about shares. Wait for their answers, or take that back first.",
    today: "Someone you asked today hasn't answered. Try again tomorrow.",
    leaving: "Someone who shares is closing their account. Try again in two weeks.",
    same: "That's already the plan for next month.",
    players: (n: number) => some(n, "player", "players"), few: "Fewer than 10 players",
    paid: (amount: string, n: number) => `${amount} to ${some(n, "creator", "creators")}`,
    clips: (count: string) => `${count} from fan clips`, streams: (count: string) => `${count} from streams`,
    brought: "Players brought", payout: "Paid to creators", most: "Most players brought",
    who: "We count players who were new to the game when they tapped Play on a creator's clip or stream. They have 30 days to play at least 15 minutes as paying members.",
    howShared: "If clips or streams brought nobody one month, their part goes to the other side. If neither did, it stays with your studio.",
    limited: (part: string) => `You lost money elsewhere this month, so creators get at most ${part} of your whole month.`,
    game: "A game",
    title: "Creator pool", off: "Off", split: "How it splits", half: "Half and half",
    parts: (clips: string, streams: string) => `Fan clips ${clips} · streams ${streams}`,
    wants: (name: string) => `${name} wants to change the creator pool`,
    first: "It comes off the top, before anyone gets their share. Nothing changes until everyone says yes.",
    from: (day: string) => `From ${day}`, now: "Now", wanted: "Asked for",
    starts: (day: string) => `Starts on ${day} if everyone says yes this month.`,
    shares: (day: string) => `Shares from ${day}`,
    before: (day: string, part: string) => `From ${day}, ${part} goes to the creator pool first.`,
    stops: (day: string) => `Off from ${day}. Creators keep what they earned until then.`,
    agreed: (day: string) => `Everyone said yes to this change from ${day}.`,
    waiting: (names: string) => `Asked · waiting for ${names}`,
    no: (name: string) => `You said no. Nothing changes, and ${name} sees your answer.`,
    refused: (names: string) => `${names} said no, so nothing changes.`,
    again: (day: string) => `You can ask again on ${day}.`,
    ended: "Your last question is over. It changed nothing. A question ends after 7 days, when you take it back, or when someone in it can't be asked any more.",
  },
  shares: {
    title: "Who gets a share", row: (name: string, now: string) => `${name} · now ${now}`, fresh: (name: string) => `${name} · new`, you: "You",
    agreed: "Everyone said yes to these shares. A change needs everyone's yes again.",
    soon: (day: string) => `Everyone said yes. These shares start on ${day}. Until then, the old ones stay.`,
    // An ask that is open while agreed shares haven't started yet.
    both: (day: string) => `The shares everyone said yes to start on ${day}, and these wait for everyone's yes.`,
    alone: "Just you for now.", aloneGo: "Share the money", change: "Change shares", see: "See the ask",
    asked: (names: string) => `Asked · waiting for ${names}`, oldStay,
    // An ask that waits for the reader. It's the first row on Money.
    wants: (name: string) => `${name} wants to change shares`, wantsLine: "Everyone has to say yes", look: "Look at it", saidYes: "You said yes", saidNo: "You said no",
    // For whoever asked. It never says which of the two it was, or why someone can't be in it.
    ended: "Your last ask is over. It changed nothing. An ask ends when you take it back, or when someone in it can't be asked any more.",
    // Who can see what on the public page. Only friends can, while the maker is under 18, and it isn't there without a game out and the maker's page up.
    seen: {
      anyone: "Anyone", friends: (studio: string) => `For now, only ${studio}'s friends`, each: "each person's share", named: "your name and your share", share: "your share",
      now: (who: string, what: string, studio: string) => `${who} can see ${what} on ${studio}'s money page, but never how much.`,
      later: (who: string, what: string, studio: string) => `${studio} gets a money page once a game is out and its own page is up. ${who} can see ${what} there, but never how much.`,
      // For someone under 18 who is asked.
      member: `You show there as "${teamMember}", not by name.`,
    },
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
    stuck: "Someone in this ask is closing their account, so it can't finish.",
    yes: "Yes, that's fine", no: "No, keep it as it is", sending: "Sending", failed: didntSend,
    saidYes: (names: string) => `You said yes. Waiting for ${names}.`, saidNo: (name: string) => `You said no. The old shares stay, and ${name} sees your answer.`,
    change: "Change my answer", agreed: (day: string) => `Everyone said yes. These shares start on ${day}.`,
    replaced: "Newer shares took the place of these.",
    // For everyone in it, whoever took it back. It also ends when someone in it closes their account, and then their share can change.
    gone: "This ask is over. It changed nothing.",
  },
  // How you're paid. None of it shows while nobody can be paid.
  ways: {
    title: "How you're paid", line: "Pick one way. A change made before the 10th counts for that month's payday.",
    bank: (end: string) => `Cash to your bank, ending ${end}`, wallet: (end: string) => `USDC to your wallet, ending ${end}`,
    here: "Your share goes here. Coinflow sends it.", said: "Your bank said no", change: "Change",
    cash: "Cash", usdc: "USDC", toBank: (end: string) => `To your bank, ending ${end}`, toWallet: (end: string) => `To your wallet, ending ${end}`,
    noBank: "No bank yet", noWallet: "No wallet yet", noWalletTitle: "No USDC wallet yet", noWalletLine: "Add one first.",
    addBank: "Add a bank", addWallet: "Add a wallet", changeBank: "Change the bank", changeWallet: "Change the wallet",
    set: (day: string, way: string, next: string) => `${day} is already set: ${way}. A change now starts on ${next}.`,
    next: "Your next pay", inBank: (amount: string) => `${amount} in your bank`, inUsdc: (amount: string) => `${amount} in USDC`, nothing: "Nothing yet: your share waits for a bank or wallet",
    // How a payday that is already set is made, inside `set`.
    setBank: "cash to your bank", setWallet: "USDC to your wallet", walletSaid: "Your pay didn't get to your wallet",
    save: "Save", saving: "Saving", failed: didntSave, saved: (day: string) => `Saved. We pay you this way from ${day}.`,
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
    gone: "You're signed out, so nothing was saved. Sign in, then try again.",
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
    done: "Tax form done", doneLine: "If anything changed, change it here.", change: "Change", keep: "Keep it as it is",
    // A form that was opened to change a done one, and then closed or sent. Nobody tells Ruken which.
    kept: "If you didn't send the new form, the old one stays.",
    goesOn: "Your pay doesn't stop while a changed form is checked.",
  },
  fans: {
    title: "Bring a fan", go: "Your link",
    line: (studio: string) => `When someone joins Ruken from your link, half of what they add to the makers' pool comes to ${studio} for 12 months, whatever they play.`,
    row: "Share your link.", beta: "Fans who join now count from their first payment.",
    link: "Your link", share: "Share your link", shareName: "your link", message: (studio: string) => `Join Ruken from ${studio}'s link`, address: (handle: string) => `ruken.io/join/@${handle}`,
    none: "No fans yet", noneLine: "Put your link where your players are: your itch.io page, your videos, your posts.", noGame: "Your link works once a game of yours is out and your own page is up.",
    brought: "Fans you brought", count: fans, from: "joined from your link", inMonth: (amount: string, month: string) => `${amount} in ${month}`, months: "Month by month",
    ends: "First fan's 12 months end", ended: (n: number) => n === 1 ? "Still counting · 1 fan's 12 months ended" : `Still counting · ${n.toLocaleString("en-US")} fans' 12 months ended`,
    rule: "It comes from the makers' pool, never from the fan. Someone who was already a member doesn't count.", who: "You see how many joined, never who.",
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
  // One line each, on pages that have words of their own.
  home: { title: "Money", none: "No money yet", soFar: (month: string, amount: string) => `${month} so far: ${amount}`, asked: "Shares wait for your answer" },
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
    again: "This computer can't see your money yet. Type npx ruken sign-in and press Yes, so it can.",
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
