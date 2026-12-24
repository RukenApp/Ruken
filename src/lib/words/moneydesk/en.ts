// Every word of the staff money rooms (spec 2026-12-22 slice 10): Money, one payment, Close a month, Refunds and disputes, a fix
// line, Held payouts, Payday, Who can be paid, Cash out and Money questions, with the money lines of the second yes, the
// Record and Set up. The makers' are in ../money. Each starts from what staff.html draws.
// Words every staff page shares stay in ../staff: "Sure?", "done alone", "Say why", Try again, Search, Open and the record's own.
// Amounts, days, months, percents and names come in already written for the person's language.
const inRecord = "This goes in the record.";
const recorded = "It's in the record.";
const back = "Go back";
const takeBack = "Take it back";
const findOut = "Find out what happened, then add a fix line.";
const askYes = "Ask for a second yes";
const cantUndo = "This can't be undone.";
const goesFinal = "Its statements go final. This can't be undone; a mistake is fixed on next month's statement.";
const noAnswer = "Coinflow didn't answer. Try again.";
const nothingMoved = "Nothing moved.";
// Someone suspended, under 18 or with no bank waits longer than the next one.
const owedAgain = "They're owed it again. It goes on the next payday they can be paid on.";
const runsAgain = "Payday can run again. A list that was agreed to can go out within the hour.";
const some = (n: number, one: string, more: string) => n === 1 ? `1 ${one}` : `${n.toLocaleString("en-US")} ${more}`;
const people = (n: number) => some(n, "person", "people");
const accounts = (n: number) => some(n, "account", "accounts");
const areFinal = (n: number) => `${some(n, "statement is", "statements are")} final`;

export const words = {
  locale: "en",
  back: "Back to Money", title: "Money", held: "Held payouts",
  /** While real money is off, the rooms have no press. */
  off: "Nobody pays on Ruken yet, so there's nothing to press here.",
  // The 6 numbers, on every press that lets money leave.
  code: {
    label: "The 6 numbers from your code app", line: "Money needs new numbers each time, even when you're signed in.",
    wrong: "Those numbers didn't work. They change every 30 seconds, so type the new ones.", used: "Those numbers were used already. Wait for the next ones.",
    locked: "Too many wrong tries. You can't press this or sign in to the staff pages for 15 minutes.",
  },
  /** Someone who is the only one who can say yes reads `alone`, never `title`, `needs` or any other line about a second person: `hold.two`,
   *  `hold.safeTwo`, `cashOut.two`, `payouts.two`. Their button is the ask's own yes, such as `asks.fix.yes`, and not `askYes`. */
  two: {
    title: "Two people, every time", needs: "A second person must say yes.", alone: "Nobody else on staff can say yes to this, so your yes is enough. The record marks it \"done alone\".",
    notAlone: "Someone else on staff can say yes to this, so it can't be you.", second: `You're the second person. ${inRecord}`,
    started: (name: string, when: string) => `${name} started it ${when}`, yes: (name: string, when: string) => `${name} said yes ${when}`,
    you: (when: string) => `You started it ${when}`, waiting: "Waiting for a second yes. Nothing changes until then.", askYes, takeBack, back,
    moved: "This changed since it was asked. Look again, then ask again.", takenBack: "Taken back. Nothing changed.",
    /** No answer came in time, and the ask isn't open any more. */
    late: "This was answered. It took longer than usual.",
    /** What each ask says. Who answers must have the right job, and can't be the one who asked. */
    asks: {
      payday: { ask: (who: string, amount: string, n: number) => `${who}: pay ${amount} to ${people(n)}?`, yes: "Yes, pay everyone", no: "No, don't pay yet",
        does: (day: string) => `Nothing goes out before ${day}. Anyone who runs payday can stop it, but not a payout that's already on its way.` },
      month: { ask: (who: string, month: string) => `${who}: close ${month}?`, yes: "Yes, close it", no: "No, not yet",
        does: goesFinal },
      hold_paid: { ask: (who: string, name: string, amount: string) => `${who}: pay ${name}'s held ${amount}?`, yes: "Yes, pay it", no: "No, keep holding",
        does: owedAgain },
      hold_fake: { ask: (who: string, name: string, amount: string) => `${who}: send ${name}'s held ${amount} back to the makers' pool?`, yes: "Yes, it was fake play", no: "No, keep holding",
        does: `Every maker shares it. ${cantUndo}` },
      give_back: { ask: (who: string, name: string, amount: string) => `${who}: give ${name}'s ${amount} back?`, yes: "Yes, give it back", no: "No, don't give it back",
        does: `We tell the bank we won't fight it. ${cantUndo}` },
      fix: { ask: (who: string, name: string, amount: string) => `${who}: add a fix line of ${amount} for ${name}?`, yes: "Yes, add it", no: "No, don't add it",
        does: (month: string) => `It goes on ${month}'s statement, and they read why.` },
      fix_books: { ask: (who: string, amount: string) => `${who}: fix Ruken's books by ${amount}?`, yes: "Yes, fix them", no: "No, leave them", does: "No maker's money changes." },
      settle: { ask: (who: string) => `${who}: settle something that doesn't fit the books?`, yes: "Yes, settle it", no: "No, leave it", does: "No money moves." },
      coinflow_said: { ask: (who: string, name: string, amount: string) => `${who}: write down what Coinflow said about ${name}'s ${amount}?`, yes: "Yes, that's what it said", no: "No, that's not right",
        does: "We ask Coinflow once more before this counts." },
      cash_out: { ask: (who: string, amount: string) => `${who}: cash out ${amount} for Ruken?`, sure: (amount: string) => `Cash out ${amount} for Ruken?`, yes: "Yes, send it", no: "No, don't send it",
        does: "It comes out of Ruken's own share. What makers are owed can't be touched." },
      way: { ask: (who: string) => `${who}: change where Ruken's money goes?`, yes: "Yes, that's Ruken's", no: "No, don't change it",
        does: "It takes the place of the old bank, or the old wallet. A cash-out that still waits to go to the old one won't go." },
      payouts: { ask: (who: string) => `${who}: turn payouts back on?`, yes: "Yes, turn it on", no: "No, keep it off", does: runsAgain },
    },
  },
  // Ruken's money, and the way to every other money room.
  ruken: {
    state: { open: (month: string) => `${month} · not closed yet`, closed: (month: string) => `${month} · waits to go final`, final: (month: string, day: string) => `${month} · final since ${day}` },
    year: "This year", none: "No money yet", noneLine: "It shows here once someone pays.", save: "Save as a file", failed: "The numbers didn't load",
    in: "Money in", keeps: "Ruken keeps", keepsLine: "After tax, payment and payout fees, refunds, disputes and fixes", keepsWhy: (percent: string) => `Half of what memberships leave, and ${percent} of what extras leave.`,
    owed: "Owed to makers", paidOn: (day: string) => `Paid on ${day}`, soFar: (paid: string, owed: string) => `Paid so far ${paid} · still owed ${owed}`,
    went: "Where the money went", makers: "Makers", own: "Ruken", fees: "Tax and payment fees", costs: "Lost fees and payout fees", again: "Given back a second time", fixed: "Fixes to Ruken's books",
    memberships: "Memberships", half: "half of what's left goes to the makers' pool", extras: (n: number) => `Extras sold · ${n.toLocaleString("en-US")}`, share: (percent: string) => `Ruken keeps ${percent} of what's left`,
    given: "Refunds and disputes", back: (amount: string) => `${amount} back to the people who paid`, turned: (amount: string) => `${amount} came back from disputes we lost before`,
    disputed: (amount: string) => `${amount} in dispute`, earlier: (amount: string) => `${amount} still in dispute from earlier`,
    // A payment for longer than a month is put aside, and then shared out or given back.
    aside: (amount: string) => `${amount} from longer payments was put aside until their last day`,
    split: (amount: string) => `${amount} from longer payments is counted now that their last day has passed`,
    freed: (amount: string) => `${amount} that was put aside went back to the people who paid`,
    onward: (amount: string) => `${amount} of the makers' pool wasn't shared out. It goes into next month's.`,
    brought: (amount: string) => `${amount} of what makers are owed came from last month's pool.`,
    rooms: {
      payday: (day: string) => `Payday, ${day}`, held: "Held payouts", disputes: "Refunds and disputes", people: "Who can be paid", close: (month: string) => `Close ${month}`,
      cashOut: "Cash out Ruken's share", questions: "Money questions", fix: "Add a fix line",
    },
    lines: {
      asked: "Waits for a second yes", yours: "Needs your yes", none: "Nothing waiting", held: (n: number, amount: string) => `${n.toLocaleString("en-US")} held · ${amount}`,
      disputes: (n: number) => `${some(n, "dispute", "disputes")} to answer`, cant: (n: number, amount: string) => `${people(n)} can't be paid yet · ${amount}`, due: "Ready to check and close", start: "Ready to start", early: (day: string) => `Can close from ${day}`,
      ready: (amount: string) => `${amount} ready`, questions: (n: number) => `${some(n, "question", "questions")} to answer`, closed: (day: string) => `Final since ${day}`,
    },
    // What the books couldn't take in, and what to do about each. `why` and `todo` have the same keys.
    odd: {
      title: "Doesn't fit the books", line: "None of this is counted yet.",
      why: {
        amount: "It isn't the same amount as its payment", unknown: "Its payment isn't in our books, and never will be", game: "A sale with no game", clash: "The same thing came in twice, and not the same", settled: "A fix settled this, and now it fits the books, so it could count twice",
        fee: "Coinflow hasn't said its fee yet", older: "These books hold money from before, so nothing new is counted",
      },
      todo: { amount: findOut, unknown: findOut, game: findOut, clash: findOut, settled: findOut, fee: "Wait for it. Don't add a fix line.", older: "Only the owner can settle this, by saying what that money is." },
      gone: "Its maker left, so Ruken has this part",
    },
  },
  payment: {
    title: "Payment", number: (id: string) => `Payment ${id}`, what: (amount: string, thing: string) => `${amount} · ${thing}`, bought: (name: string, day: string) => `Bought by ${name} on ${day}`, paid: (name: string, day: string) => `Paid by ${name} on ${day}`, boughtOn: (day: string) => `Bought on ${day}`, paidOn: (day: string) => `Paid on ${day}`,
    membership: "Membership", split: "Where it went", tax: "Tax", fee: "Payment fee", gets: (studio: string) => `${studio} gets`, pool: "The makers' pool gets", keeps: "Ruken keeps",
    on: (amount: string, month: string) => `${amount} · on the ${month} statement`, waits: (amount: string) => `${amount} · waits on the dispute`, off: (amount: string, month: string) => `Nothing · ${amount} came off the ${month} statement`, nothing: "Nothing",
    theirs: "Coinflow's number", copy: "Copy", refunded: (day: string) => `Given back on ${day}`, noFee: "We don't know the fee yet, so it isn't counted.",
    dispute: "Dispute", openDispute: "Open the dispute", who: "Who and what", buyer: "Member · paid for it", hidden: "Their name is hidden", maker: "Studio · made it", game: "Game",
    noRefund: "Extras and season passes are never refunded. Only membership is.", missing: "This payment isn't here.",
    whose: { title: "Who paid?", line: "Their name stays hidden until you say why.", show: "Show the name", question: "Why do you need to know?",
      seen: (why: string) => `You said why: ${why}. It's in the record. The name hides again when you leave this page.` },
  },
  close: {
    room: "Close a month", title: (month: string) => `Close ${month}`, waits: (day: string) => `Statements go final once these agree, from ${day}.`, done: (day: string) => `Closed on ${day}. Statements are final.`,
    early: (month: string, day: string) => `${month} can go final from ${day}.`, first: "An earlier month isn't final yet. Close it first.", days: (month: string) => `We're still adding up ${month}'s play.`,
    check: "Check it against Coinflow", again: "Check again", checking: "Checking…", checked: (when: string) => `Checked ${when}`, none: "Not checked yet", old: "This check is too old. Check again before you close.", oldAsk: "This check is too old now. Take back the ask or say no to it, then check again.", down: "Couldn't reach Coinflow. Try again.",
    moved: "Money moved while we checked. Try again in a minute.", since: "The books changed since this check. Check again.", sinceAsk: "The books changed since this check. Take back the ask or say no to it, then check again.",
    /** The check that the Close press makes found more to know than the one that was read. */
    news: "This check found more that waits, or that we had to guess about. Read it, then close.",
    ours: "Our books", theirs: "Coinflow", holds: (amount: string) => `Coinflow holds ${amount}`, should: (amount: string) => `Our books say it holds ${amount}`,
    agrees: "Everything matches.", differs: "These don't match. Fix them first.",
    /** Over a list with nothing in it that anyone here can fix. */
    waitsFirst: "Not everything is settled yet. There's nothing to fix.",
    differ: {
      /** What it is, by its number. A refund goes by the number of its payment. */
      payment: (id: string) => `Payment ${id}`, refund: (id: string) => `The refund of payment ${id}`, dispute: (id: string) => `Dispute ${id}`,
      theirs: (what: string, amount: string) => `${what}: Coinflow has ${amount}, and our books don't.`, ours: (what: string, amount: string) => `${what}: our books have ${amount}, and Coinflow doesn't.`,
      amount: (what: string, theirs: string, ours: string) => `${what}: Coinflow says ${theirs}, and our books say ${ours}.`, fee: (what: string) => `${what} has waited over 14 days for its fee. Write to Coinflow. Don't add a fix line.`,
      balance: (amount: string) => `${amount} is off, and no payment or payout explains it.`, sending: "A payout is on its way right now. Check again in an hour.",
      more: (n: number) => `And ${n.toLocaleString("en-US")} more.`,
    },
    // Named, and none of them stops a month. Both people read these before the second yes.
    fine: {
      title: "Known, and fine for now", none: "No money is waiting, and we didn't have to guess about any payout.", fee: (amount: string) => `Payments that wait for their fee: ${amount}`, back: (amount: string) => `Refunds that aren't in our books yet: ${amount}`,
      gone: (amount: string, who: string) => `${amount} to ${who} may have left. We count it as gone.`, cameBack: (amount: string, who: string) => `${amount} to ${who} may have come back. We count it as back.`,
      ruken: "Ruken", number: (id: string) => `Payout ${id}`, goneFees: (amount: string) => `Fees of the payouts we count as gone: ${amount}`, backFees: (amount: string) => `Fees that came back with a payout: ${amount}`,
      // A page that is opened again has only what was written down of the check, and that names no payout.
      allGone: (amount: string) => `Payouts we count as gone, with their fees: ${amount}`, allBack: (amount: string) => `Payouts we count as back, with their fees: ${amount}`, which: "Check again to see which payouts.",
    },
    go: (month: string) => `Close ${month}`, ask: (month: string) => `Close ${month}?`, line: goesFinal, once: "We ask Coinflow once more first.",
    asked: "Waiting for a second yes. Nothing is final until then.", closed: (month: string, n: number) => `${month} is closed. ${areFinal(n)}.`, saidYes: (month: string) => `${month} is closed. Its statements are final.`, by: (first: string, second: string) => `${first} asked and ${second} said yes`, byOne: (name: string) => `${name} · done alone`,
    failed: "It didn't add up, so nothing went final. Someone has to look at the books.", later: "Found something later? Add a fix line to the next statement.",
    file: "Save the books as a file", fileLine: "It has ids and amounts, and no names.", fileEarly: "You can save a month's books once it's final.", fileName: (month: string) => `ruken-books-${month}.csv`,
    columns: { day: "Day", what: "What", id: "Id", payment: "Payment", paid: "Paid, US dollars", fee: "Card fee, US dollars", account: "Account", moved: "Moved, US dollars" },
    past: "Past months", pastLine: (day: string) => `Closed ${day}`, noPast: "No month is closed yet.",
  },
  disputes: {
    title: "Refunds and disputes", line: "A dispute is a bank asking for money back for a member.", none: "No disputes", noneLine: "No bank is asking for money back.",
    one: (name: string, amount: string, thing: string) => `${name} · ${amount} · ${thing}`, by: (day: string) => `Answer by ${day}`,
    states: { open: "Needs an answer", answered: "Sent · waiting for the bank", won: "Won", lost: "Lost" },
    says: "The bank says", know: "We know", bought: (day: string) => `Bought ${day}`, paid: (day: string) => `Paid ${day}`, played: (time: string) => `Played ${time} from that day on`, notPlayed: "Not played from that day on", noPlays: "They left, so we don't know how much they played.", today: "Today isn't counted yet.",
    answer: "Your answer to the bank", hint: "Say what they bought, when, and how much they played it. Don't write anyone's name: Coinflow and the bank read this. It can't be changed after you send it.", empty: "Write an answer first.",
    send: "Send the answer", sent: `Answer sent to Coinflow. ${recorded}`, sentBy: (name: string, day: string) => `Sent by ${name} on ${day}.`,
    give: "Don't fight it, give it back", giveAsk: (name: string, amount: string) => `Give ${name}'s ${amount} back?`,
    giveLine: (name: string, amount: string) => `We tell the bank we won't fight it, and ${name} gets ${amount} back. ${cantUndo}`, ends: "Their membership ends too.", giveWhy: "Why give it back?", noWhy: "Say why first.",
    // Where the money comes from, place by place. Together they are the whole price.
    from: (amount: string) => `If it goes back, the ${amount} comes from`, came: (amount: string) => `The ${amount} came from`,
    places: {
      maker: (studio: string, month: string) => `${studio}'s ${month} statement`, pool: (month: string) => `The makers' pool of ${month}`, later: "Longer memberships, put aside for later", tax: "Tax we put aside",
      ruken: "Ruken's share", costs: "Ruken's own money",
    },
    later: (month: string) => `If the bank decides after ${month} ends, it goes on the month after.`,
    giving: "We won't fight this one. Waiting for the bank.",
    won: "The bank said we were right. The money stays.", lost: (name: string, amount: string) => `The bank gave ${amount} back to ${name}.`,
    fee: (amount: string) => `Ruken paid the ${amount} bank fee.`, turned: "The bank changed its answer.", ownCost: "This payment was already given back, so only Ruken pays.",
    late: "Coinflow says it's too late to answer. The bank decides now.", unsure: "Coinflow didn't say if it got this. We ask again every day.", ended: "The bank decided before this was sent. Nothing changed.",
    unsureFight: "Coinflow didn't say if it got this. Wait a minute, then send it again.", over: "This was answered, or the bank has decided. Nothing changed.", sending: "An answer is on its way to Coinflow. Nothing more was sent. Wait a minute, then look again.",
    unknown: "Coinflow didn't say if it got the answer from before, so nothing more was sent. Try again later.", elsewhere: "This was answered at Coinflow, not here.",
    moved: "Coinflow has your answer, but this dispute changed meanwhile. Read it again.", open: "Open the dispute", yours: "This is about your own money, so someone else on staff answers it.", membership: "Membership", member: "Someone who left",
    endedOn: (day: string) => `Ended ${day}`, lately: "Ended in the last 90 days", toAnswer: "Waiting", seconds: "Refunds that wait",
    waits: "We're waiting for this payment's fee, so it isn't in the books yet.", payment: "Open the payment",
    refunds: (month: string) => `Membership refunds in ${month}`, refunded: (n: number) => some(n, "refund", "refunds"), noRefunds: "No refunds this month.",
    refundedBy: (names: string) => `by ${names}`, second: (name: string) => `A second refund for ${name}`, secondLine: (who: string) => `Asked by ${who} · needs your yes`,
    coming: "Not in the books yet", notSure: "Coinflow didn't list every dispute just now, so there can be more.",
  },
  fix: {
    title: "Add a fix line", line: "A final statement never changes. A fix goes on the next one, with why.", where: "What needs fixing?", maker: "A maker's statement", books: "Ruken's books",
    makerLine: "It gives a maker money, or takes some off.", booksLine: "Coinflow's fee wasn't what we wrote down, or something didn't fit.",
    studio: "Whose statement?", studioHint: "Their Ruken address", month: "Which month was wrong?", way: "Which way?", give: "Give them money", take: "Take some off", more: "Coinflow holds more than our books say", less: "Coinflow holds less than our books say",
    amount: "How much, in US dollars?", why: "What happened?", reads: "They read this on their statement.", go: askYes, asked: "Asked. Nothing changes until a second person says yes.", done: (month: string) => `Added to ${month}'s statement. ${recorded}`, booksDone: `The books are fixed. ${recorded}`,
    settles: "Does it settle one of these?", none: "No, it's about something else", zero: "Type 0 if no money moved. Then it only settles that.", noMonth: "No month is final yet, so there's no statement to fix.", next: "See what it does",
    // Every sum it moves, from where to where. Both people read these before their yes.
    toStudio: (amount: string, studio: string, month: string) => `${amount} goes from Ruken's own money to ${studio}'s ${month} statement.`, higher: (amount: string) => `That statement gets ${amount} higher.`,
    fromStudio: (amount: string, studio: string, month: string) => `${amount} goes from ${studio}'s ${month} statement to Ruken's own money.`, lower: (amount: string) => `That statement gets ${amount} lower.`,
    found: (amount: string) => `Coinflow holds ${amount} more than our books say. We write it as Ruken's own money.`, missing: (amount: string) => `Coinflow holds ${amount} less than our books say. Ruken's own money pays for it.`,
    theyRead: (month: string) => `They read why there, as a fix to ${month}:`, settled: (what: string, why: string) => `It settles this. ${what}: ${why}.`, later: (month: string) => `If the second yes comes after ${month} ends, it goes on the month after.`,
    wrong: { where: "Pick what needs fixing first.", way: "Pick which way first.", early: "Nobody paid yet, so there's nothing to fix.", owed: "This maker is leaving, and we owe them less than that.",
      odd: "This fits the books now, or somebody settled it. Look at the list again.", unsure: "Coinflow didn't answer, so we can't check that one. Try again.", amount: "Type an amount of money, like 12.40.", studio: "No maker has that address.", month: "Pick a month that's final.", why: "Say what happened first.", gone: "This maker left, so nothing can go on their statement." },
  },
  // Money we aren't paying yet.
  hold: {
    creators: "Creator pay", source: (name: string) => `Creator pay from ${name}`, came: (day: string) => `First played on ${day}`,
    players: (n: number) => `${n} ${n === 1 ? "player" : "players"}`,
    studioFirst: "Decide about the studio’s held money for this month first.", conflict: "Someone else has to decide. Some of this money could come back to you.",
    creatorTwo: "Two people decide what happens to held creator pay.",
    creatorFake: "If we already took the money off, this covers it. The rest goes back to the studio. If the studio is gone or its plays were fake, the makers’ pool gets it.",
    creatorAsk: (who: string, name: string, amount: string) => `${who} thinks ${name} earned ${amount} from fake plays. Do you agree?`,
    creatorAsked: "Asked someone else to check for fake plays.", creatorDone: "We recorded that the plays were fake.",
    markFake: (about: string) => `mark ${about} as fake play`, markedFake: (who: string, about: string) => `${who} marked ${about} as fake play`,
    title: "Held payouts", line: "Money we're not paying yet, and why. They see the reason.", two: "Paying it, or sending fake-play money back to the makers' pool, needs two people.",
    none: "Nothing held", noneLine: "No money is waiting for a look.", one: (name: string, amount: string) => `${name} · ${amount}`, by: (name: string, day: string) => `Held by ${name} on ${day}`, reads: (why: string) => `They read: "${why}"`,
    go: "Hold it", ask: (name: string, amount: string) => `Hold ${name}'s ${amount}?`, whole: (month: string, n: number) => `${month}'s share for ${people(n)}.`, part: (month: string, game: string) => `The part of ${month}'s share that came from ${game}.`,
    safe: `It waits and isn't paid on payday. They see the reason you pick, and never your note. ${inRecord}`, safeTwo: "Letting it go needs two people.", why: "What they read", dont: "Don't", held: (amount: string, name: string) => `Held ${amount} for ${name}. ${recorded}`,
    empty: "Pick what they read, and write your note first.", most: (amount: string) => `Only ${amount} is still owed, so that's the most you can hold.`, sent: "This money was already sent, so it can't be held.", onWay: "This money is on its way, so it can't be held.",
    pay: "Pay it", payAsk: (name: string, amount: string) => `Pay ${name}'s ${amount}?`, payLine: "It goes back to what they're owed, and goes on the next payday they can be paid on.", keep: "Keep holding",
    suspended: (name: string, until: string) => `${name} is still suspended, until ${until}. Most of the time we wait until a suspension ends.`,
    fake: "It was fake", fakeAsk: "It was fake play?", fakeLine: (name: string, amount: string, month: string) => `${name}'s ${amount} goes back to the makers' pool in ${month}, shared by every maker. They read that the plays weren't real.`,
    askedPay: "Asked for a second yes to pay it.", askedFake: "Asked for a second yes to send it back to the pool.", notYours: "Only Money people, Leads and the owner can let held money go.",
    // Unit I4's, for the owner to read. `noNames` belongs at every box for a reason in the money rooms.
    noNames: "Don't write anyone's name here.", note: "Your note, for staff only", noted: (why: string) => `Our note: "${why}"`, from: (n: number) => n ? `From ${accounts(n)}` : "All of the share",
    already: "This money is held already.", brought: "These plays brought no money.", gone: "This is the part of someone who closed their account, so it can't be paid. It stays held.",
    stays: (amount: string) => `${amount} of this is the part of someone who closed their account. Paying the rest leaves that part held.`, own: "Some of this money is yours, so someone else on staff looks at it.",
    paid: `${owedAgain} ${recorded}`, faked: `It's back in the makers' pool. ${recorded}`, pool: "Money that turns out to be from fake play goes back to the makers' pool next month.",
  },
  plays: {
    title: (game: string) => `Plays behind ${game}'s share`, line: "Tick the accounts whose plays look fake. We work out what they brought.", back: "Back to Held payouts", pick: "Pick a studio, a month and a game", month: "Month", game: "Game", studio: "Studio",
    account: "Account", made: (day: string) => `Made ${day}`, hours: (n: number) => some(n, "hour", "hours"), brought: (amount: string) => `Brought ${amount}`, share: (amount: string) => `${amount} in all`,
    ticked: (n: number, amount: string) => `${accounts(n)} ticked · ${amount}`, hold: (amount: string) => `Hold ${amount}`, wholeGame: "Hold the whole game's share", none: "No plays counted for this game that month.", notFinal: "You can hold money once its month is final.",
    differs: "The shares don't come out the same now, so you can't tick accounts here. You can still hold a whole share. Tell the owner.",
    // Unit I4's, for the owner to read.
    biggest: (n: number) => `The ${n} biggest shares are here. Type a studio's address to see its games.`, nothing: "This studio made nothing that month.", mostTicked: (n: number) => `You can tick ${accounts(n)} at a time.`,
    whose: "Press one to see whose it is. You say why first.", held: "Held already", open: "See the plays behind it", gone: "This account is gone",
    whoseIs: { title: "Whose account is it?", line: "Their name stays hidden until you say why.", show: "Show the name", question: "Why do you need to know?",
      seen: (why: string) => `You said why: ${why}. It's in the record. The name hides again when you leave this page.` },
  },
  payday: {
    name: "Payday", title: (day: string) => `Payday, ${day}`, line: (least: string, owed: string) => `This pays everyone owed ${least} or more: ${owed} is owed in all.`, closed: (month: string, day: string) => `${month} closed on ${day}.`,
    start: "Start payday", starting: "Asking Coinflow…", again: "Start it again", notYet: (month: string) => `Payday can start once ${month} is final.`, nobody: "Nobody can be paid this time.",
    toPay: "To pay", sent: "Sent", paid: "Paid", people, held: "Held", notIn: "Not in this payday", next: "Waits for next month", under: (n: number, least: string) => `${people(n)} owed under ${least}`, cant: "Can't be paid yet",
    look: {
      title: "Look at these first", line: "They may be fine. You decide.", none: "Nothing looks odd.",
      young: (game: string, amount: string) => `${game}'s share: ${amount}`, youngLine: "Over half of its paid hours came from accounts under 30 days old.", plays: "See the plays",
      wallet: (name: string) => `${name} changed their wallet`, firstWallet: (name: string) => `${name} added a wallet`, walletLine: (day: string) => `They saved it on ${day}, just before the 10th.`, confirm: "Ask them to confirm", asked: (name: string) => `We asked ${name} to confirm their new wallet.`,
      big: (name: string, amount: string) => `${name}: ${amount}`, bigLine: "That's over 5 times their last pay.",
      own: (n: number) => n === 1 ? "One of these is about your own money, so someone else on staff looks at it." : `${n.toLocaleString("en-US")} of these are about your own money, so someone else on staff looks at them.`,
      /** Why nobody is asked about a wallet. The other whys are those of Who can be paid. */
      not: { newer: "They saved another bank or wallet after this one, so we can't ask them about it.", leaving: "They're closing their account, so we can't ask them about it." },
    },
    how: "How they asked to be paid", bank: "Cash to a bank", wallet: "USDC to a wallet", way: (n: number, amount: string) => `${people(n)} · ${amount}`, all: (n: number) => `See all ${n.toLocaleString("en-US")}`, allTitle: (n: number) => `All ${n.toLocaleString("en-US")}`,
    toBank: (end: string) => `bank ending ${end}`, toWallet: (end: string) => `USDC wallet ending ${end}`, more: "Show more", holdOne: "Hold one person", hold: "Hold",
    other: (name: string) => `${name} started it, so someone else says yes. Any Money person, Lead or the owner can, but not ${name}.`, mine: "You started it, so someone else says yes.",
    yes: "Yes, pay everyone", yesAsk: (amount: string, n: number) => `Pay ${amount} to ${people(n)}?`, yesLine: (day: string) => `Payouts go out from ${day}. A payout can't be undone once it's sent.`, yesGo: "Pay everyone",
    approved: (day: string) => `Ready. Payouts go out from ${day}. ${recorded}`, sending: (n: number, all: number) => `Sending through Coinflow · ${n.toLocaleString("en-US")} of ${all.toLocaleString("en-US")} sent.`, done: "Payday is done.",
    off: "Payouts are turned off in Set up, so nothing goes out until they're on again.",
    stop: "Stop this payday", stopAsk: "Stop this payday?", stopLine: `Nobody else is paid until someone starts it again. One that's on its way can't be called back. Say why. ${inRecord}`, stopGo: "Stop payday",
    stopped: "Stopped", stoppedBy: (name: string, why: string) => `Stopped by ${name}: "${why}"`, nobodyPaid: "Nobody was paid.", somePaid: (n: number) => `${people(n)} got their pay sent first. The rest is still owed.`,
    short: "Coinflow doesn't hold enough", shortLine: (has: string, needs: string) => `It has ${has} ready, and this payday needs ${needs}. Nobody else is paid until there's enough.`,
    wrong: { month: "No month is final yet.", open: "This payday was already started.", coinflow: noAnswer, changed: "The list changed since you saw it. Look at it again.",
      old: "Coinflow took too long, so nothing was started. Press again, and it goes on from there." },
    /** Said before a second list, and after one was made. */
    refused: (n: number) => `${people(n)} had their bank or wallet refused on the last list. If Coinflow refuses it again, they have to add another one.`,
    notAsked: (n: number) => `Coinflow said nothing new about ${people(n)}, so the list goes by what it said last.`,
    onWay: (n: number) => `${some(n, "payout is", "payouts are")} on the way and can't be called back.`, twice: "Coinflow refused them twice, so ask it why first.", missed: "They can't be paid now.",
    /** Whys that Ruken writes in the record. */
    pay: (month: string) => `${month}'s pay.`, replaced: (month: string) => `The list for ${month} took its place`, tookBack: "It was taken back",
    before: "Other lists", states: { asked: "Waits for a second yes", approved: "Not all sent yet", done: "Done", stopped: "Stopped" },
    failed: (n: number, amount: string) => `${n.toLocaleString("en-US")} didn't go through · ${amount}`, failedLine: "Their money stays safe. Once they fix it, it goes on the next payday they can be paid on.", seeCant: "See who can't be paid",
    why: { bank: "The bank said no.", wallet: "It didn't get to the wallet.", person: "Coinflow can't pay this person.", other: "Coinflow said no.", short: "Coinflow didn't hold enough.", returned: "The bank sent it back.", never: "It was never sent." },
    leftOut: { stopped: "Payday stopped", suspended: "Suspended", way: "No good bank or wallet now", confirm: "New wallet not confirmed", check: "Coinflow has to check them again", tax: "Tax form needs fixing", nothing: "Nothing owed any more" },
    // One payout nobody can explain. It holds up only that person.
    lost: {
      title: "We're asking Coinflow about this one.", one: (name: string, amount: string) => `${name} · ${amount}`, since: (day: string) => `On its way since ${day}`, line: "It isn't sent twice, and it isn't lost: it's in our books. Everyone else is paid as usual.",
      again: "Ask Coinflow again", asking: "Asking Coinflow…", same: "Coinflow says the same as before.", write: "Write to Coinflow and wait for its answer. Then put it in here.",
      said: "What did Coinflow answer?", arrived: "It arrived", never: "It was never sent", back: "It came back",
      arrivedLine: "It counts as paid.", neverLine: owedAgain, backLine: "They're owed it again. They fix their bank or wallet first.",
      number: "Coinflow's number for this payout", noNumber: "Type Coinflow's number first.", why: "What did it write?", go: askYes, asked: "Asked for a second yes.", down: `${noAnswer} Nothing was written down.`,
      changed: "Coinflow's answer changed since this was asked, so it doesn't count. Look at it again.", done: `Written down. ${recorded}`,
      old: "That took too long. Press again.", badNumber: "That isn't a number Coinflow gave for this payout. Check it.", gave: (number: string) => `Coinflow's number: ${number}`, open: "Open the payout",
      odd: "Coinflow answered about another payout, so nothing was written down. Write to Coinflow about it.",
      /** What Coinflow's search said last. Both people read it, because what they write down can say something else. */
      search: {
        none: "Coinflow's search doesn't find it.", sent: "Coinflow's search still says it was sent.", paid: "Coinflow's search still says it was paid.",
        failed: "Coinflow's search says it failed.", returned: "Coinflow's search says it came back.", stuck: "Coinflow's search says it failed, but not that the money is back.",
      },
      /** The number itself is never shown: whoever enters an answer reads it in Coinflow's letter. */
      held: "We have a number from Coinflow for this payout, and it gives one when it takes a payout. The number in its letter has to be that one.",
      /** For one of Ruken's own cash-outs, in place of the lines about a maker. */
      own: { line: "It isn't sent twice, and it isn't lost: it's in our books.", never: "Nothing left, so it can be cashed out again.", back: "It can be cashed out again." },
    },
  },
  who: {
    title: "Who can be paid", line: (n: number, month: string) => n === 1 ? `1 person is owed for ${month}.` : `${n.toLocaleString("en-US")} people are owed for ${month}.`,
    tabs: { cant: "Can't be paid yet", small: (least: string) => `Under ${least}`, held: "Held", ready: "Ready", gone: "Left Ruken" },
    all: "Everyone can be paid", allLine: "Nobody is missing a bank, a wallet or a tax form.", waits: (n: number, amount: string) => n === 1 ? `This person is owed ${amount}. It waits for them.` : `These ${n.toLocaleString("en-US")} are owed ${amount} in all. It waits for them.`,
    row: (why: string, amount: string) => `${why} · owed ${amount}`, heldRow: (amount: string) => `Held · ${amount}`, owes: (amount: string) => `Owes ${amount} from later months`,
    /** Staff read why. The keys are what `payState()` answers. */
    why: {
      off: "Payouts aren't on", suspended: "Suspended", "in-flight": "We're asking Coinflow about their last pay", owes: "Below zero", nothing: "Nothing owed", "under-18": "Under 18", "no-way": "No bank or wallet", "bank-no": "Bank or wallet said no last payday",
      confirm: "New wallet not confirmed", checking: "Coinflow is checking them", "check-no": "Coinflow couldn't check who they are", tax: "No tax form, or one to fix", "next-time": "Bank or wallet came on or after the 10th", small: "Under the least we pay", "pay-no": "Coinflow said no twice, so ask it why", ready: "Ready",
    },
    /** For `check-no`, when Coinflow never checked them. */
    notChecked: "Coinflow hasn't checked who they are yet",
    confirm: "Ask them to confirm", confirmed: (name: string) => `We asked ${name} to confirm their new wallet. They aren't paid until they do.`, asked: (name: string, why: string) => `We asked ${name} to confirm their new wallet. Right now: ${why}.`, already: "We asked them already.",
    /** Why nobody is asked about a new wallet, when that would change nothing. */
    not: { bank: "This payday still goes to their bank.", usdc: "This payday still goes to the wallet they had before.", own: "It's your own wallet, so someone else on staff asks." }, search: "Search by name", nobody: "Nobody here.",
    gone: "These people left Ruken and couldn't be paid. We still owe it.", goneOne: "Someone who left", open: "Open", failed: "The list didn't load",
  },
  cashOut: {
    title: "Cash out Ruken's share", line: (ready: string, owed: string) => `${ready} is ready. The ${owed} owed to makers is set aside and can't be cashed out.`, two: "One person asks, and another says yes.",
    kept: "Ruken kept in closed months", lost: "Lost in the open month", costs: "Running costs", back: "Kept back for refunds and disputes", drawn: "Cashed out before", less: (amount: string) => `− ${amount}`, ready: "Ready", waits: (amount: string) => `${amount} from longer payments isn't Ruken's yet.`,
    under: "Coinflow doesn't hold this much extra yet", short: (amount: string) => `Ruken has to keep ${amount} more before anything is ready.`, why: "Ruken's own share.", place: (way: string, address: string) => `${way}: ${address}`,
    owing: "Makers still owe this back", fees: "Set aside for Coinflow's fees",
    odd: "Coinflow answers about another payout, so nothing can be cashed out yet. Write to Coinflow first.", oddCashOut: "Open that cash-out", oddPayout: "Open that payout", pick: "Pick where it goes first.",
    much: "How much?", all: (amount: string) => `All of it (${amount})`, only: (amount: string) => `Only ${amount} is ready.`, wrong: "Type an amount of money, like 500.", as: "As", cash: "Cash", usdc: "USDC", bank: (end: string) => `To Ruken's bank, ending ${end}`, wallet: (end: string) => `To Ruken's USDC wallet, ending ${end}`,
    fee: "Enough always stays for Coinflow's fees. This one's fee shows here once it's sent.", feeWas: (amount: string) => `Coinflow's fee: ${amount}`, go: askYes, asked: (amount: string) => `You asked for ${amount}. Nothing moves until a second person says yes.`, takeBack,
    sent: (amount: string) => `Yes. ${amount} goes out next. ${recorded}`, gone: (amount: string) => `${amount} is on its way.`, no: (name: string, why: string) => `${name} said no: "${why}"`, failed: `Coinflow couldn't send it. ${nothingMoved} Try again.`, now: (amount: string) => `Only ${amount} is ready now, so ${nothingMoved.toLowerCase()} Ask again for less.`, open: "A cash-out is already waiting.",
    before: "Before", one: (amount: string, way: string, day: string) => `${amount} · ${way} · ${day}`, by: (first: string, second: string) => `${first} started · ${second} said yes`, byOne: (name: string) => `${name} · done alone`, none: "Nothing cashed out yet", states: { next: "Goes out next", gone: "On its way", paid: "Paid", failed: "Didn't go", returned: "Came back", less: "Didn't go", way: "Didn't go", stopped: "Stopped" }, waiting: "Waits", wont: "Won't go",
    holds: { less: "Less is ready now, so this one won't go.", way: "The owner changed where Ruken's money goes, so this one won't go.", odd: "This one waits until Coinflow explains another payout." },
    stop: "Stop this cash-out", stopAsk: "Stop this cash-out?", stopLine: `It hasn't gone yet, so nothing moves. You can ask again after. Say why. ${inRecord}`, stopGo: "Stop it", stopDone: `Stopped. ${nothingMoved}`, stopped: (why: string) => `It was stopped: "${why}"`,
    returned: "It came back, so it can be cashed out again.", notEnough: `Less was ready when it was time to send it. ${nothingMoved}`, left: `The owner changed where Ruken's money goes before it was sent. ${nothingMoved}`,
    where: { title: "Where Ruken's money goes", only: "Only the owner can change where Ruken's money goes.", none: "The owner hasn't added a bank or wallet for Ruken yet.", change: "Change it", bank: "A bank", wallet: "A USDC wallet", address: "Ruken's USDC wallet address", twice: "Check it twice. Money sent to a wrong address can't come back.", yes: "Yes, that's Ruken's", saved: `Saved. ${recorded}`,
      bankLine: "It goes to the bank you gave Coinflow for Ruken.", noBank: "Coinflow has no bank for Ruken that's ready. Add it at Coinflow first.", wrong: "That isn't a wallet address. Copy it again.", asked: "Asked. Nothing changes until a second person says yes.",
      moved: "The owner changed where Ruken's money goes. Look at it again.", ends: "A cash-out still waits to go to the old one. It won't go once this changes.", why: "Where Ruken's money goes." },
    keep: { title: "What Ruken keeps back", costs: "For running costs, in US dollars", back: "For refunds and disputes, in US dollars", save: "Save", saved: `Saved. ${recorded}`, wrong: "Type an amount of money, like 600. It can be 0." },
  },
  questions: {
    title: "Money questions", line: "Makers ask about a line on a statement, or about held money. One answer each, so make it whole.", none: "No questions", noneLine: "Nobody is asking about money.",
    one: (name: string, month: string, line: string) => `${name} · ${month} · ${line}`, asked: (when: string) => `Asked ${when}`, statement: "Open the statement", here: "They ask about this:", held: "Held money",
    label: "Your answer", hint: "Say it plainly, with the numbers. Never say which player or fan it was, or why someone else's pay waits.", send: "Send the answer", sent: `Sent. They read it in their Studio inbox. ${recorded}`, empty: "Write an answer first.", long: (most: number) => `Keep it to ${most} letters.`,
    right: "They're right? Send this, then add a fix line.", fix: "Add a fix line", already: "Someone already answered this.", own: "This is about your own money, so someone else answers.",
    // For the owner to read.
    missing: (n: number) => n === 1 ? "1 question isn't here, because its statement isn't as it was written. Tell the owner." : `${n.toLocaleString("en-US")} questions aren't here, because their statement isn't as it was written. Tell the owner.`,
  },
  /** Set up's payouts switch, in the shape of `setUp.switches` in ../staff. `theySee` takes what ../money says while it's off. */
  payouts: {
    title: "Payouts", line: "Payday can run", ask: "Turn payouts off?", off: "Payday can't run. Nobody loses money: it waits. One that's on its way can't be called back.",
    back: "Turn payouts back on?", on: runsAgain, theySee: (says: string) => `Makers see: "${says}"`, two: "Turning sign-ups, buying or payouts back on needs a second yes.",
  },
  /** Money rights for one person on staff. */
  tick: {
    line: "Start payday and cash out, say yes to money, and refunds", ask: (name: string) => `Let ${name} start and say yes to money?`,
    does: (name: string) => `${name} could start payday and cash out, and be the second yes on someone else's. Nobody can say yes to money they started, unless they're the only one who can.`, yes: (name: string) => `Yes, let ${name}`,
  },
  /** One sentence for each money line in the Record, in the shape of `record.did` in ../staff. No line holds an amount or an address. */
  did: {
    started: (who: string, day: string) => `${who} started payday for ${day}`, approved: (who: string, day: string) => `${who} said yes to payday for ${day}`, stopped: (who: string, day: string) => `${who} stopped payday for ${day}`,
    looked: (who: string, about: string) => `${who} asked Coinflow about the pay of ${about}`, askedSaid: (who: string, about: string) => `${who} put in what Coinflow said about the pay of ${about}`, said: (who: string, about: string) => `${who} said yes to what Coinflow said about the pay of ${about}`,
    confirm: (who: string, about: string) => `${who} asked ${about} to confirm a new wallet`, held: (who: string, about: string) => `${who} held money of ${about}`, askedPay: (who: string, about: string) => `${who} asked to pay the held money of ${about}`, askedFake: (who: string, about: string) => `${who} asked to send the held money of ${about} back to the pool`,
    letGo: (who: string, about: string) => `${who} let the held money of ${about} go`, fake: (who: string, about: string) => `${who} sent the held money of ${about} back to the pool`,
    fought: (who: string, about: string) => `${who} answered a dispute of ${about}`, askedGive: (who: string, about: string) => `${who} asked to give back the disputed money of ${about}`, gave: (who: string, about: string) => `${who} gave back the disputed money of ${about}`,
    askedFix: (who: string, about: string) => `${who} asked for a fix line for ${about}`, fixed: (who: string, about: string) => `${who} said yes to a fix line for ${about}`, askedBooks: (who: string) => `${who} asked to fix Ruken's books`, booksFixed: (who: string) => `${who} said yes to a fix of Ruken's books`,
    askedCash: (who: string) => `${who} asked to cash out Ruken's share`, cashed: (who: string) => `${who} said yes to a cash-out`, kept: (who: string) => `${who} changed what Ruken keeps back`, way: (who: string) => `${who} changed where Ruken's money goes`,
    payment: (who: string) => `${who} opened a payment`,
  },
};
