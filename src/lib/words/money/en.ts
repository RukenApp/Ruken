// Money and statements (Slice 10). Keep copy for the other pages in ../moneypages so these first loads stay small.
// Amounts, days, months, percents and names come in already written for the person's language.
const connection = "Check your Wi-Fi or data, then try again.";
const didntSend = "It didn't send. " + connection;
const didntSave = "It didn't save. " + connection;
const retry = "Try again";
const oldStay = "Until everyone says yes, the old shares stay.";
const teamMember = "A team member";
// Only while payouts are on: in the free beta nothing shows up.
const showsHere = "When members buy your extras or play your games, the money shows up here.";
// The same words as How makers are paid, in ../makerpages. True while nobody pays.
const nobodyPays = "Nobody pays yet: Ruken is free until launch.";
const isItYours = "Is this wallet yours?";
const taxFirst = "We need it before we can pay you.";
// Once a payday is over and it still wasn't sent, on Money and in a statement. No day is in it: nobody can promise one.
const paydayLate = "Payday is late. Your money is safe, and we'll tell you when it's sent.";
const some = (n: number, one: string, more: string) => (n === 1 ? `1 ${one}` : `${n.toLocaleString("en-US")} ${more}`);
const fans = (n: number) => some(n, "fan", "fans");

export const words = {
  locale: "en",
  /** What every amount is in, as Intl calls it. The same in every language. */
  currency: "USD",
  title: "Money",
  back: "Back to Money",
  studio: "Back to Studio",
  studioName: "Studio",
  connection,
  retry,
  failed: "Your money didn't load",
  loading: "Loading",
  limited: "You've done that a lot. Wait a little, then try again.",
  missing: "This isn't here.",
  page: {
    // "From" the 10th and the 15th: people at Ruken press the buttons, and no day is promised that depends on them.
    line: (least: string) =>
      `Statements are final from the 10th. We pay from the 15th, once you're owed ${least}. Only you, people with a share and the people at Ruken who need it see this.`,
    // For someone under 18, whom nobody pays yet, so it promises no payday.
    young:
      "Statements are final from the 10th. Only you, people with a share and the people at Ruken who need it see this.",
    // While nobody can pay or be paid. Nothing here speaks of a bank, a wallet or a tax form, because none can be added.
    off: (least: string) =>
      `${nobodyPays} From launch, statements are final from the 10th, and we pay from the 15th, once you're owed ${least}. Only you, people with a share and the people at Ruken who need it see this.`,
    // While payouts are off, `pay.off` says it instead.
    none: "No money yet",
    noneLine: showsHere,
    noneBank: "Add a bank now, so it's ready.",
    paused: "Payday is paused. Your money is safe.",
    late: (month: string) => `${month}'s statement is late. Your money is safe, and we'll tell you when it's final.`,
    overdue: paydayLate,
    // One that isn't as it was written. For the owner to read.
    missing: (n: number) =>
      n === 1
        ? "One of your statements isn't here. Something is wrong with it, and we're looking into it."
        : `${n} of your statements aren't here. Something is wrong with them, and we're looking into it.`,
    moved: (day: string) => `Banks are closed on the 15th, so we pay from ${day}.`,
    // The three tiles.
    coming: (day: string) => `Coming from ${day}`,
    paid: (day: string) => `Paid on ${day}`,
    waiting: "Waiting",
    sent: "On its way",
    soFar: (month: string) => `${month} so far`,
    final: (day: string) => `Final from ${day}`,
    poolLater: "The makers' pool is added from the 10th.",
    // Once a 10th has passed and its month still isn't final.
    poolLate: "The makers' pool is added when a month's statement is final.",
    year: (studio: string) => `${studio} this year`,
    upTo: (month: string) => `Up to ${month}`,
    open: (studio: string) => `Anyone can see how ${studio}'s money is shared, but never how much.`,
    openGo: "See that page",
    // While the maker is under 18.
    openFriends: (studio: string) =>
      `For now, only ${studio}'s friends can see how its money is shared, but never how much.`,
  },
  /** One card on top, and only the person themselves and staff ever see it. The keys are what `payState()` answers. */
  pay: {
    // `page.off` stands above it and says that nobody pays yet.
    off: { title: "No money yet", line: "From launch, you earn when members buy your extras or play your games." },
    suspended: { title: "Your money waits", line: "We don't pay while your account is paused. Your money is safe." },
    "in-flight": {
      title: "We're asking Coinflow about your last pay.",
      line: "We don't know yet if it went through. The rest of your money waits until we do.",
    },
    owes: {
      title: "Nothing to pay you yet",
      line: (amount: string) => `${amount} comes off what you earn next. You don't have to send us anything.`,
    },
    nothing: { title: "No money yet", line: showsHere },
    "under-18": { title: "Your money is safe.", line: "We can't pay people under 18 yet." },
    "no-way": {
      title: "You haven't added a bank yet",
      line: "Your share waits until you do. A bank or a USDC wallet both work.",
      go: "Add a bank",
    },
    "bank-no": {
      bank: (day: string) => `Your bank said no to the ${day} pay.`,
      bankLine: (amount: string) =>
        `Your ${amount} is safe with us. Check your bank. Once it's fixed, we send it on the next payday you can be paid on.`,
      wallet: (day: string) => `The ${day} pay didn't get to your wallet.`,
      walletLine: (amount: string) =>
        `Your ${amount} is safe with us. Check your wallet's address. Once it's fixed, we send it on the next payday you can be paid on.`,
      go: "Fix it",
    },
    confirm: {
      title: isItYours,
      line: "You changed where your money goes, so we check with you first. Your money waits until you say yes.",
      go: "Look at it",
      firstLine: "You added a wallet, so we check with you first. Your money waits until you say yes.",
    },
    checking: {
      title: "Coinflow is checking",
      line: "Coinflow checks who you are before your first pay. Your money waits, and it's safe.",
    },
    "check-no": {
      title: "Coinflow couldn't check who you are",
      line: "Open Coinflow's form and try again. Your money waits, and it's safe.",
      go: retry,
      // Never checked yet.
      first: "One more thing: Coinflow checks who you are",
      firstLine: "It has to do that before your first pay. Your money waits, and it's safe.",
      firstGo: "Open the form",
      // The form was finished, and then Coinflow couldn't be asked what came of it.
      unasked: {
        title: "We couldn't reach Coinflow yet",
        line: "So we don't know yet how your check went. Your money waits, and it's safe.",
        go: retry,
      },
    },
    tax: {
      title: "One more thing: the tax form",
      line: taxFirst,
      go: "Fill it in",
      fix: "Your tax form needs fixing",
      fixLine: "Something on it isn't right. Your money waits until it's fixed.",
      fixGo: "Fix it",
    },
    // Nothing worked before the 10th, so this payday pays them nothing. `small` is the title for someone owed less than we pay out.
    "next-time": {
      title: (next: string) => `You're paid from ${next}`,
      small: (next: string) => `Your next payday is ${next}`,
      // While payday is paused or a statement is late, so no day is sure.
      unsure: "Your money waits",
      line: (day: string) => `Your bank or wallet came too late for ${day}. Your money is safe.`,
    },
    small: {
      title: (least: string) => `Paid once you're owed ${least}`,
      line: (amount: string) => `You're owed ${amount} so far. It waits here until then.`,
    },
    "pay-no": {
      title: "Coinflow said no to your pay twice",
      line: "Your money is safe with us. Someone at Ruken asks Coinflow why, and we try again on the next payday.",
    },
    ready: { title: (day: string) => `Coming from ${day}`, line: "You don't have to do anything." },
  },
  /** All that others in a split are told about someone. Why, when it isn't a missing bank or wallet, is nobody else's to know. */
  others: {
    noWay: (name: string) => `waits until ${name} adds a bank or wallet`,
    waits: (name: string) => `${name}'s share waits`,
  },
  // Money held while a person at Ruken looks. That person picks one of these reasons, and writes nothing to them: the keys are `HOLD_REASONS`. Unit I4's, for the owner to read.
  held: {
    title: (amount: string) => `${amount} waits while we look`,
    why: (reason: string) => `Why: ${reason}`,
    reasons: {
      plays: "We're checking this month's plays.",
      studio: "We're checking something about this studio.",
      check: "We check some payouts by hand. This is one of them.",
    },
    line: "If it's fine, it goes back to what you're owed. If the plays were fake, it goes back to the makers' pool.",
    creator: "This is creator pay. If the plays were real, the money goes back to what you're owed.",
    creatorFake: (amount: string) => `We looked, and the plays weren't real. You don't earn this ${amount} for them.`,
    paid: (amount: string) => `We looked, and it's fine. ${amount} is back in what you're owed.`,
    fake: (amount: string) => `We looked, and the plays weren't real. ${amount} went back to the makers' pool.`,
  },
  earned: {
    title: "What you earned",
    back: "Back to What you earned",
    home: "Back to Creator studio",
    homeName: "Creator studio",
    total: "What you made",
    line: "Makers who turn on a creator pool pay you when your fan clips and streams bring them players.",
    year: "Paid this year",
    payments: (n: number) => some(n, "payment", "payments"),
    all: "For everything you do on Ruken",
    atLeast: (n: number) => n.toLocaleString("en-US") + " or more players",
    from: (month: string) => "Where " + month + "'s money came from",
    clips: "fan clips",
    streams: "streams",
    brought: (players: string) => players + " brought",
    "players-back": (players: string) => players + " got their money back",
    "players-again": (players: string) => players + "' payments came back after all",
    waits: (amount: string) => amount + " waits because new players can still take their money back.",
    held: "Held money",
    studio: "Studio",
  },
  statements: {
    title: "Statements",
    none: "No statements yet",
    older: "Older months",
    open: "Open",
    openOne: (month: string) => `Open ${month}`,
    openOf: (month: string, studio: string) => `Open ${month} of ${studio}`,
    final: (month: string) => `${month} · final`,
    paid: (month: string, day: string) => `${month} · paid ${day}`,
    waits: (month: string) => `${month} · your share waits`,
    part: (month: string) => `${month} · part of your share waits`,
    fake: (month: string) => `${month} · money went back to the makers' pool`,
  },
  statement: {
    /** The browser's title for one. */
    tab: (month: string, studio: string) => `${month} · ${studio}`,
    final: (day: string) => `Final on ${day}.`,
    coming: (day: string) => `Coming from ${day}.`,
    paid: (day: string) => `Paid on ${day}.`,
    overdue: paydayLate,
    made: (studio: string) => `What ${studio} made`,
    total: (studio: string) => `${studio}'s money`,
    shared: "Shared out",
    /** The keys are the first part of a line's key. */
    lines: {
      sales: (n: number) => `Extras sold · ${some(n, "sale", "sales")}`,
      fees: "Tax and payment fees",
      ruken: (percent: string) => `Ruken keeps ${percent}`,
      pool: (hours: number) => `Makers' pool · from members who played ${some(hours, "hour", "hours")}`,
      fans: (n: number) => `Bring a fan · ${fans(n)}`,
      "fan-back": "A fan got their money back",
      dispute: "Taken back by a card company",
      "dispute-back": "A card company gave it back",
      fix: (month: string) => `A fix to ${month}`,
      creators: (part: string, made: string) => `Creator pool · up to ${part} of what your games made (${made})`,
      "creators-back": "Creator pool adjustment",
    },
    /** What a line says when it's opened. A fix says the reason staff wrote. */
    more: {
      fees: "What it costs to take each payment, and any tax in it.",
      ruken: "This is counted after tax and payment fees.",
      pool: "Each member's part goes to the games they played, by their own hours. Money from members who played nothing is shared by everyone's hours.",
      fans: "Half of what each fan you brought adds to the makers' pool.",
      creators: "Each game's part goes to the creators who brought players to that game.",
      "creators-back": "A change to creator pay from an earlier month.",
      "fan-back": "Your part of that payment goes back too.",
      dispute: "The person who paid asked their bank for the money back, and got it. Your part goes back too.",
      "dispute-back": "The bank changed its answer, so your part is yours again.",
    },
    person: (name: string, percent: string) => `${name} · ${percent}`,
    you: (name: string) => `You (${name})`,
    left: "Someone who left",
    waits: "your share waits",
    part: "part of your share waits",
    toBank: (end: string) => `cash to your bank, ending ${end}`,
    toWallet: (end: string) => `USDC to your wallet, ending ${end}`,
    paidBank: (end: string) => `paid to your bank, ending ${end}`,
    paidWallet: (end: string) => `paid to your wallet, ending ${end}`,
    below: "This month is below zero, so it comes off what comes in later. Nobody has to send us money.",
    failed: "This statement didn't load",
    save: "Save as a file",
    saving: "Saving",
    saveFailed: didntSave,
    file: {
      name: (month: string) => `ruken-money-${month}.csv`,
      columns: { line: "Line", game: "Game", amount: "US dollars", why: "Why" },
    },
  },
  // A question about one line, or about held money.
  ask: {
    go: "Ask",
    title: "Ask about this line",
    held: "Ask about this money",
    heldMoney: "Held money",
    label: "Your question",
    hint: "Type your question",
    about: (line: string) => `Ask about ${line}`,
    yours: (question: string) => `You asked: ${question}`,
    line: "A person at Ruken answers in your Studio inbox.",
    send: "Send",
    sending: "Sending",
    failed: didntSend,
    sent: "Sent. A person answers in your Studio inbox.",
    asked: "Asked · waiting for an answer",
    answered: (when: string) => `Ruken answered · ${when}`,
    empty: "Type your question first.",
    long: (most: number) => `Keep it to ${most} letters.`,
    many: (most: number) => `You can ask ${most} questions a day. Ask this one tomorrow.`,
    late: (days: number) => `You can ask for ${days} days after a statement is final. That time is over.`,
    /** In the terminal, where each line has a number. */ which: (last: number) => `Pick a line from 1 to ${last}.`,
  },
  pool: {
    line: "Pay the creators whose fan clips and streams bring players to your games.",
    part: (percent: string) => `${percent} of what your games make`,
    change: "Change creator pool",
    how: "How much of what your games make",
    save: "Save",
    ask: "Ask everyone",
    needs: "Everyone who shares the money has to say yes first.",
    sharesAsked: "You're asking everyone about shares. Wait for their answers, or take that back first.",
    today: "Someone you asked today hasn't answered. Try again tomorrow.",
    leaving: "Someone who shares is closing their account. Try again in two weeks.",
    same: "That's already the plan for next month.",
    players: (n: number) => some(n, "player", "players"),
    few: "Fewer than 10 players",
    paid: (amount: string, n: number) => `${amount} to ${some(n, "creator", "creators")}`,
    clips: (count: string) => `${count} from fan clips`,
    streams: (count: string) => `${count} from streams`,
    brought: "Players brought",
    payout: "Paid to creators",
    most: "Most players brought",
    who: "We count players who were new to the game when they tapped Play on a creator's clip or stream. They have 30 days to play at least 15 minutes as paying members.",
    howShared:
      "If clips or streams brought nobody one month, their part goes to the other side. If neither did, it stays with your studio.",
    limited: (part: string) =>
      `You lost money elsewhere this month, so creators get at most ${part} of your whole month.`,
    game: "A game",
    title: "Creator pool",
    off: "Off",
    split: "How it splits",
    half: "Half and half",
    parts: (clips: string, streams: string) => `Fan clips ${clips} · streams ${streams}`,
    wants: (name: string) => `${name} wants to change the creator pool`,
    first: "It comes off the top, before anyone gets their share. Nothing changes until everyone says yes.",
    from: (day: string) => `From ${day}`,
    now: "Now",
    wanted: "Asked for",
    starts: (day: string) => `Starts on ${day} if everyone says yes this month.`,
    shares: (day: string) => `Shares from ${day}`,
    before: (day: string, part: string) => `From ${day}, ${part} goes to the creator pool first.`,
    stops: (day: string) => `Off from ${day}. Creators keep what they earned until then.`,
    agreed: (day: string) => `Everyone said yes to this change from ${day}.`,
    waiting: (names: string) => `Asked · waiting for ${names}`,
    no: (name: string) => `You said no. Nothing changes, and ${name} sees your answer.`,
    refused: (names: string) => `${names} said no, so nothing changes.`,
    again: (day: string) => `You can ask again on ${day}.`,
    ended:
      "Your last question is over. It changed nothing. A question ends after 7 days, when you take it back, or when someone in it can't be asked any more.",
  },
  shares: {
    title: "Who gets a share",
    row: (name: string, now: string) => `${name} · now ${now}`,
    fresh: (name: string) => `${name} · new`,
    you: "You",
    agreed: "Everyone said yes to these shares. A change needs everyone's yes again.",
    soon: (day: string) => `Everyone said yes. These shares start on ${day}. Until then, the old ones stay.`,
    // An ask that is open while agreed shares haven't started yet.
    both: (day: string) => `The shares everyone said yes to start on ${day}, and these wait for everyone's yes.`,
    alone: "Just you for now.",
    aloneGo: "Share the money",
    change: "Change shares",
    see: "See the ask",
    asked: (names: string) => `Asked · waiting for ${names}`,
    oldStay,
    // An ask that waits for the reader. It's the first row on Money.
    wants: (name: string) => `${name} wants to change shares`,
    wantsLine: "Everyone has to say yes",
    look: "Look at it",
    saidYes: "You said yes",
    saidNo: "You said no",
    // For whoever asked. It never says which of the two it was, or why someone can't be in it.
    ended:
      "Your last ask is over. It changed nothing. An ask ends when you take it back, or when someone in it can't be asked any more.",
    // Who can see what on the public page. Only friends can, while the maker is under 18, and it isn't there without a game out and the maker's page up.
    seen: {
      anyone: "Anyone",
      friends: (studio: string) => `For now, only ${studio}'s friends`,
      each: "each person's share",
      named: "your name and your share",
      share: "your share",
      now: (who: string, what: string, studio: string) =>
        `${who} can see ${what} on ${studio}'s money page, but never how much.`,
      later: (who: string, what: string, studio: string) =>
        `${studio} gets a money page once a game is out and its own page is up. ${who} can see ${what} there, but never how much.`,
      // For someone under 18 who is asked.
      member: `You show there as "${teamMember}", not by name.`,
    },
  },
  // How you're paid. None of it shows while nobody can be paid.
  ways: {
    title: "How you're paid",
    line: "Pick one way. A change made before the 10th counts for that month's payday.",
    bank: (end: string) => `Cash to your bank, ending ${end}`,
    wallet: (end: string) => `USDC to your wallet, ending ${end}`,
    here: "Your share goes here. Coinflow sends it.",
    said: "Your bank said no",
    change: "Change",
    cash: "Cash",
    usdc: "USDC",
    toBank: (end: string) => `To your bank, ending ${end}`,
    toWallet: (end: string) => `To your wallet, ending ${end}`,
    noBank: "No bank yet",
    noWallet: "No wallet yet",
    noWalletTitle: "No USDC wallet yet",
    noWalletLine: "Add one first.",
    addBank: "Add a bank",
    addWallet: "Add a wallet",
    changeBank: "Change the bank",
    changeWallet: "Change the wallet",
    set: (day: string, way: string, next: string) => `${day} is already set: ${way}. A change now starts on ${next}.`,
    next: "Your next pay",
    inBank: (amount: string) => `${amount} in your bank`,
    inUsdc: (amount: string) => `${amount} in USDC`,
    nothing: "Nothing yet: your share waits for a bank or wallet",
    // How a payday that is already set is made, inside `set`.
    setBank: "cash to your bank",
    setWallet: "USDC to your wallet",
    walletSaid: "Your pay didn't get to your wallet",
    save: "Save",
    saving: "Saving",
    failed: didntSave,
    saved: (day: string) => `Saved. We pay you this way from ${day}.`,
  },
  // These three messages also appear on Money or a statement. The rest of each group lives in ../moneypages.
  add: { gone: "You're signed out, so nothing was saved. Sign in, then try again." },
  answer: { stuck: "Someone in this ask is closing their account, so it can't finish." },
  tax: { done: "Tax form done" },
  fans: {
    title: "Bring a fan",
    go: "Your link",
    line: (studio: string) =>
      `When someone joins Ruken from your link, half of what they add to the makers' pool comes to ${studio} for 12 months, whatever they play.`,
    row: "Share your link.",
    beta: "Fans who join now count from their first payment.",
    link: "Your link",
    share: "Share your link",
    shareName: "your link",
    message: (studio: string) => `Join Ruken from ${studio}'s link`,
    address: (handle: string) => `ruken.io/join/@${handle}`,
    none: "No fans yet",
    noneLine: "Put your link where your players are: your itch.io page, your videos, your posts.",
    noGame: "Your link works once a game of yours is out and your own page is up.",
    brought: "Fans you brought",
    count: fans,
    from: "joined from your link",
    inMonth: (amount: string, month: string) => `${amount} in ${month}`,
    months: "Month by month",
    ends: "First fan's 12 months end",
    ended: (n: number) =>
      n === 1
        ? "Still counting · 1 fan's 12 months ended"
        : `Still counting · ${n.toLocaleString("en-US")} fans' 12 months ended`,
    rule: "It comes from the makers' pool, never from the fan. Someone who was already a member doesn't count.",
    who: "You see how many joined, never who.",
  },
  // One line each, on pages that have words of their own.
  home: {
    title: "Money",
    none: "No money yet",
    soFar: (month: string, amount: string) => `${month} so far: ${amount}`,
    asked: "Shares wait for your answer",
  },
};

export { connection, didntSend, isItYours, nobodyPays, taxFirst, teamMember };
