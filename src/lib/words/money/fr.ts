import { countsIn } from "../counts.ts";
import type { MoneyWords } from "./shape.ts";

const counts = countsIn("fr");
/** "de" before a name or a month: "de mars", "d'avril". */
const de = (name: string) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(name) ? `d'${name}` : `de ${name}`);
/** A month at the start of a line: French writes it with a small letter inside one. */
const capital = (month: string) => month.charAt(0).toUpperCase() + month.slice(1);
const connection = "Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.";
const didntSend = "Ce n'est pas parti. " + connection;
const didntSave = "Ça ne s'est pas enregistré. " + connection;
const retry = "Réessayer";
const oldStay = "Tant que tout le monde n'a pas dit oui, les anciennes parts restent.";
const teamMember = "Un membre de l'équipe";
// Only while payouts are on: in the free beta nothing shows up.
const showsHere = "Quand des membres achètent tes extras ou jouent à tes jeux, l'argent s'affiche ici.";
// The same words as How makers are paid, in ../makerpages. True while nobody pays.
const nobodyPays = "Personne ne paie encore : Ruken est gratuit jusqu'au lancement.";
const isItYours = "Ce portefeuille est-il à toi ?";
const taxFirst = "Il nous le faut avant de pouvoir te payer.";
// Once a payday is over and it still wasn't sent, on Money and in a statement. No day is in it: nobody can promise one.
const paydayLate =
  "Le jour de paiement a du retard. Ton argent est en sécurité, et on te préviendra quand il sera envoyé.";
const fans = (n: number) => counts(n, { one: "# fan", other: "# fans" });

export const words = {
  locale: "fr",
  /** What every amount is in, as Intl calls it. The same in every language. */
  currency: "USD",
  title: "Argent",
  back: "Retour à Argent",
  studio: "Retour au Studio",
  studioName: "Le Studio",
  connection,
  retry,
  failed: "Ton argent ne s'est pas chargé",
  loading: "Chargement",
  limited: "Tu as fait ça beaucoup de fois. Attends un peu, puis réessaie.",
  missing: "On ne trouve pas ça.",
  page: {
    // "From" the 10th and the 15th: people at Ruken press the buttons, and no day is promised that depends on them.
    line: (least: string) =>
      `Les relevés sont définitifs à partir du 10. On paie à partir du 15, dès qu'on te doit ${least}. Personne ne voit cette page à part toi, les personnes qui ont une part et celles de Ruken qui en ont besoin.`,
    // For someone under 18, whom nobody pays yet, so it promises no payday.
    young:
      "Les relevés sont définitifs à partir du 10. Personne ne voit cette page à part toi, les personnes qui ont une part et celles de Ruken qui en ont besoin.",
    // While nobody can pay or be paid. Nothing here speaks of a bank, a wallet or a tax form, because none can be added.
    off: (least: string) =>
      `${nobodyPays} À partir du lancement, les relevés sont définitifs à partir du 10, et on paie à partir du 15, dès qu'on te doit ${least}. Personne ne voit cette page à part toi, les personnes qui ont une part et celles de Ruken qui en ont besoin.`,
    // While payouts are off, `pay.off` says it instead.
    none: "Pas encore d'argent",
    noneLine: showsHere,
    noneBank: "Ajoute une banque dès maintenant, pour que ce soit prêt.",
    paused: "Le jour de paiement est en pause. Ton argent est en sécurité.",
    late: (month: string) =>
      `Le relevé ${de(month)} a du retard. Ton argent est en sécurité, et on te préviendra quand il sera définitif.`,
    overdue: paydayLate,
    // One that isn't as it was written.
    missing: (n: number) =>
      counts(n, {
        one: "Un de tes relevés n'est pas ici. Il a un problème, et on cherche pourquoi.",
        other: "# de tes relevés ne sont pas ici. Ils ont un problème, et on cherche pourquoi.",
      }),
    moved: (day: string) => `Les banques sont fermées le 15, donc on paie à partir du ${day}.`,
    // The three tiles.
    coming: (day: string) => `Arrive à partir du ${day}`,
    paid: (day: string) => `Payé le ${day}`,
    waiting: "En attente",
    sent: "En route",
    soFar: (month: string) => `${capital(month)} jusqu'ici`,
    final: (day: string) => `Définitif à partir du ${day}`,
    poolLater: "La cagnotte des auteurs est ajoutée à partir du 10.",
    // Once a 10th has passed and its month still isn't final.
    poolLate: "La cagnotte des auteurs est ajoutée quand le relevé du mois est définitif.",
    year: (studio: string) => `${studio} cette année`,
    upTo: (month: string) => `Jusqu'à ${month}`,
    open: (studio: string) =>
      `Tout le monde peut voir comment l'argent ${de(studio)} est partagé, mais jamais combien.`,
    openGo: "Voir cette page",
    // While the maker is under 18.
    openFriends: (studio: string) =>
      `Pour l'instant, seuls les amis ${de(studio)} peuvent voir comment son argent est partagé, mais jamais combien.`,
  },
  /** One card on top, and only the person themselves and staff ever see it. The keys are what `payState()` answers. */
  pay: {
    // `page.off` stands above it and says that nobody pays yet.
    off: {
      title: "Pas encore d'argent",
      line: "À partir du lancement, tu gagnes de l'argent quand des membres achètent tes extras ou jouent à tes jeux.",
    },
    suspended: {
      title: "Ton argent attend",
      line: "On ne paie pas tant que ton compte est en pause. Ton argent est en sécurité.",
    },
    "in-flight": {
      title: "On interroge Coinflow sur ton dernier paiement.",
      line: "On ne sait pas encore s'il est passé. Le reste de ton argent attend qu'on le sache.",
    },
    owes: {
      title: "Rien à te payer pour l'instant",
      line: (amount: string) => `${amount} sont déduits de tes prochains gains. Tu n'as rien à nous envoyer.`,
    },
    nothing: { title: "Pas encore d'argent", line: showsHere },
    "under-18": {
      title: "Ton argent est en sécurité.",
      line: "On ne peut pas encore payer les personnes de moins de 18 ans.",
    },
    "no-way": {
      title: "Tu n'as pas encore ajouté de banque",
      line: "Ta part attend que tu le fasses. Une banque ou un portefeuille USDC, les deux marchent.",
      go: "Ajouter une banque",
    },
    "bank-no": {
      bank: (day: string) => `Ta banque a refusé le paiement du ${day}.`,
      bankLine: (amount: string) =>
        `Tes ${amount} sont en sécurité chez nous. Vérifie ta banque. Une fois que c'est corrigé, on les envoie au prochain jour de paiement où on peut te payer.`,
      wallet: (day: string) => `Le paiement du ${day} n'est pas arrivé dans ton portefeuille.`,
      walletLine: (amount: string) =>
        `Tes ${amount} sont en sécurité chez nous. Vérifie l'adresse de ton portefeuille. Une fois que c'est corrigé, on les envoie au prochain jour de paiement où on peut te payer.`,
      go: "Corriger",
    },
    confirm: {
      title: isItYours,
      line: "Tu as changé l'endroit où va ton argent, donc on vérifie d'abord avec toi. Ton argent attend que tu dises oui.",
      go: "Regarder",
      firstLine: "Tu as ajouté un portefeuille, donc on vérifie d'abord avec toi. Ton argent attend que tu dises oui.",
    },
    checking: {
      title: "Coinflow vérifie",
      line: "Coinflow vérifie qui tu es avant ton premier paiement. Ton argent attend, et il est en sécurité.",
    },
    "check-no": {
      title: "Coinflow n'a pas pu vérifier qui tu es",
      line: "Ouvre le formulaire de Coinflow et réessaie. Ton argent attend, et il est en sécurité.",
      go: retry,
      // Never checked yet.
      first: "Encore une chose : Coinflow vérifie qui tu es",
      firstLine: "Il doit le faire avant ton premier paiement. Ton argent attend, et il est en sécurité.",
      firstGo: "Ouvrir le formulaire",
      // The form was finished, and then Coinflow couldn't be asked what came of it.
      unasked: {
        title: "On n'a pas encore pu joindre Coinflow",
        line: "On ne sait donc pas encore ce qu'a donné ta vérification. Ton argent attend, et il est en sécurité.",
        go: retry,
      },
    },
    tax: {
      title: "Encore une chose : le formulaire fiscal",
      line: taxFirst,
      go: "Remplir",
      fix: "Ton formulaire fiscal est à corriger",
      fixLine: "Quelque chose n'y est pas bon. Ton argent attend que ce soit corrigé.",
      fixGo: "Corriger",
    },
    // Nothing worked before the 10th, so this payday pays them nothing. `small` is the title for someone owed less than we pay out.
    "next-time": {
      title: (next: string) => `On te paie à partir du ${next}`,
      small: (next: string) => `Ton prochain jour de paiement est le ${next}`,
      // While payday is paused or a statement is late, so no day is sure.
      unsure: "Ton argent attend",
      line: (day: string) =>
        `Ta banque ou ton portefeuille est arrivé trop tard pour le ${day}. Ton argent est en sécurité.`,
    },
    small: {
      title: (least: string) => `On te paie dès qu'on te doit ${least}`,
      line: (amount: string) => `On te doit ${amount} jusqu'ici. En attendant, cet argent reste ici.`,
    },
    "pay-no": {
      title: "Coinflow a refusé ton paiement deux fois",
      line: "Ton argent est en sécurité chez nous. Quelqu'un chez Ruken demande pourquoi à Coinflow, et on réessaie au prochain jour de paiement.",
    },
    ready: { title: (day: string) => `Arrive à partir du ${day}`, line: "Tu n'as rien à faire." },
  },
  /** All that others in a split are told about someone. Why, when it isn't a missing bank or wallet, is nobody else's to know. */
  others: {
    noWay: (name: string) => `attend que ${name} ajoute une banque ou un portefeuille`,
    waits: (name: string) => `La part ${de(name)} attend`,
  },
  // Money held while a person at Ruken looks. The keys are `HOLD_REASONS`.
  held: {
    title: (amount: string) => `${amount} en attente pendant qu'on regarde`,
    why: (reason: string) => `Raison : ${reason}`,
    reasons: {
      plays: "On vérifie les parties de ce mois.",
      studio: "On vérifie quelque chose à propos de ce studio.",
      check: "On vérifie certains paiements à la main. C'est le cas de celui-ci.",
    },
    line: "Si tout va bien, cet argent revient dans ce qu'on te doit. Si les parties étaient fausses, il retourne dans la cagnotte des auteurs.",
    creator: "C'est de l'argent de créateur. Si les parties étaient vraies, il revient dans ce qu'on te doit.",
    creatorFake: (amount: string) =>
      `On a regardé, et les parties n'étaient pas vraies. Tu ne gagnes pas ces ${amount}.`,
    paid: (amount: string) => `On a regardé, et tout va bien. ${amount} sont de retour dans ce qu'on te doit.`,
    fake: (amount: string) =>
      `On a regardé, et les parties n'étaient pas vraies. ${amount} sont retournés dans la cagnotte des auteurs.`,
  },
  earned: {
    title: "Ce que tu as gagné",
    back: "Retour à Ce que tu as gagné",
    home: "Retour au Studio de créateur",
    homeName: "Studio de créateur",
    total: "Tes gains",
    line: "Les auteurs qui activent une cagnotte des créateurs te paient quand tes clips de fan et tes directs leur amènent des joueurs.",
    year: "Payé cette année",
    payments: (n: number) => counts(n, { one: "# paiement", other: "# paiements" }),
    all: "Pour tout ce que tu fais sur Ruken",
    atLeast: (n: number) => counts(n, { one: "# joueur ou plus", other: "# joueurs ou plus" }),
    from: (month: string) => "D'où vient l'argent " + de(month),
    clips: "clips de fan",
    streams: "directs",
    brought: (players: string) => players + " amenés",
    "players-back": (players: string) => "Remboursés : " + players,
    "players-again": (players: string) => "Paiements finalement revenus : " + players,
    waits: (amount: string) => amount + " en attente, car de nouveaux joueurs peuvent encore se faire rembourser.",
    held: "Argent retenu",
    studio: "Le studio",
  },
  statements: {
    title: "Relevés",
    none: "Pas encore de relevés",
    older: "Mois plus anciens",
    open: "Ouvrir",
    openOne: (month: string) => `Ouvrir ${month}`,
    openOf: (month: string, studio: string) => `Ouvrir ${month} pour ${studio}`,
    final: (month: string) => `${capital(month)} · définitif`,
    paid: (month: string, day: string) => `${capital(month)} · payé le ${day}`,
    waits: (month: string) => `${capital(month)} · ta part attend`,
    part: (month: string) => `${capital(month)} · une partie de ta part attend`,
    fake: (month: string) => `${capital(month)} · de l'argent est retourné dans la cagnotte des auteurs`,
  },
  statement: {
    /** The browser's title for one. */
    tab: (month: string, studio: string) => `${capital(month)} · ${studio}`,
    final: (day: string) => `Définitif le ${day}.`,
    coming: (day: string) => `Arrive à partir du ${day}.`,
    paid: (day: string) => `Payé le ${day}.`,
    overdue: paydayLate,
    made: (studio: string) => `Ce que ${studio} a gagné`,
    total: (studio: string) => `L'argent ${de(studio)}`,
    shared: "Le partage",
    /** The keys are the first part of a line's key. */
    lines: {
      sales: (n: number) => `Extras vendus · ${counts(n, { one: "# vente", other: "# ventes" })}`,
      fees: "Taxes et frais de paiement",
      ruken: (percent: string) => `Ruken garde ${percent}`,
      pool: (hours: number) =>
        `Cagnotte des auteurs · de membres qui ont joué ${counts(hours, { one: "# heure", other: "# heures" })}`,
      fans: (n: number) => `Amène un fan · ${fans(n)}`,
      "fan-back": "Un fan s'est fait rembourser",
      dispute: "Repris par une société de cartes",
      "dispute-back": "Rendu par une société de cartes",
      fix: (month: string) => `Une correction pour ${month}`,
      creators: (part: string, made: string) =>
        `Cagnotte des créateurs · jusqu'à ${part} de ce que tes jeux ont gagné (${made})`,
      "creators-back": "Ajustement de la cagnotte des créateurs",
    },
    /** What a line says when it's opened. A fix says the reason staff wrote. */
    more: {
      fees: "Ce que coûte chaque paiement reçu, et les taxes qu'il contient.",
      ruken: "C'est calculé après les taxes et les frais de paiement.",
      pool: "La part de chaque membre va aux jeux auxquels il a joué, selon ses propres heures. L'argent des membres qui n'ont joué à rien est partagé selon les heures de tout le monde.",
      fans: "La moitié de ce que chaque fan que tu as amené ajoute à la cagnotte des auteurs.",
      creators: "La part de chaque jeu va aux créateurs qui ont amené des joueurs à ce jeu.",
      "creators-back": "Un changement dans la paie des créateurs d'un mois précédent.",
      "fan-back": "Ta part de ce paiement est rendue aussi.",
      dispute:
        "La personne qui a payé a demandé à sa banque de lui rendre l'argent, et l'a obtenu. Ta part est rendue aussi.",
      "dispute-back": "La banque a changé sa réponse, donc ta part est de nouveau à toi.",
    },
    person: (name: string, percent: string) => `${name} · ${percent}`,
    you: (name: string) => `Toi (${name})`,
    left: "Quelqu'un qui est parti",
    waits: "ta part attend",
    part: "une partie de ta part attend",
    toBank: (end: string) => `virement vers ta banque (finit par ${end})`,
    toWallet: (end: string) => `USDC vers ton portefeuille (finit par ${end})`,
    paidBank: (end: string) => `payé sur ta banque (finit par ${end})`,
    paidWallet: (end: string) => `payé dans ton portefeuille (finit par ${end})`,
    below:
      "Ce mois est en dessous de zéro, donc il est déduit de ce qui arrivera plus tard. Personne n'a à nous envoyer d'argent.",
    failed: "Ce relevé ne s'est pas chargé",
    save: "Enregistrer le fichier",
    saving: "Enregistrement",
    saveFailed: didntSave,
    file: {
      name: (month: string) => `ruken-argent-${month}.csv`,
      columns: { line: "Ligne", game: "Jeu", amount: "Dollars américains", why: "Pourquoi" },
    },
  },
  // A question about one line, or about held money.
  ask: {
    go: "Demander",
    title: "Demander à propos de cette ligne",
    held: "Demander à propos de cet argent",
    heldMoney: "Argent retenu",
    label: "Ta question",
    hint: "Écris ta question",
    about: (line: string) => `Demander à propos de ${line}`,
    yours: (question: string) => `Tu as demandé : ${question}`,
    line: "Une personne de Ruken répond dans ta boîte du Studio.",
    send: "Envoyer",
    sending: "Envoi",
    failed: didntSend,
    sent: "Envoyé. Une personne répond dans ta boîte du Studio.",
    asked: "Demandé · en attente d'une réponse",
    answered: (when: string) => `Ruken a répondu · ${when}`,
    empty: "Écris d'abord ta question.",
    long: (most: number) => `Limite-toi à ${most} caractères.`,
    many: (most: number) =>
      `Tu peux poser ${counts(most, { one: "# question", other: "# questions" })} par jour. Pose celle-ci demain.`,
    late: (days: number) =>
      `Tu peux demander pendant ${counts(days, { one: "# jour", other: "# jours" })} après qu'un relevé est définitif. Ce délai est passé.`,
    /** In the terminal, where each line has a number. */ which: (last: number) => `Choisis une ligne de 1 à ${last}.`,
  },
  pool: {
    line: "Paie les créateurs dont les clips de fan et les directs amènent des joueurs à tes jeux.",
    part: (percent: string) => `${percent} de ce que gagnent tes jeux`,
    change: "Changer la cagnotte des créateurs",
    how: "Quelle part de ce que gagnent tes jeux",
    save: "Enregistrer",
    ask: "Demander à tout le monde",
    needs: "Toutes les personnes qui partagent l'argent doivent d'abord dire oui.",
    sharesAsked:
      "Tu demandes déjà à tout le monde pour les parts. Attends les réponses, ou retire d'abord cette demande.",
    today: "Quelqu'un à qui tu as demandé aujourd'hui n'a pas répondu. Réessaie demain.",
    leaving: "Quelqu'un qui partage l'argent est en train de fermer son compte. Réessaie dans deux semaines.",
    same: "C'est déjà ce qui est prévu pour le mois prochain.",
    players: (n: number) => counts(n, { one: "# joueur", other: "# joueurs" }),
    few: "Moins de 10 joueurs",
    paid: (amount: string, n: number) => `${amount} à ${counts(n, { one: "# créateur", other: "# créateurs" })}`,
    clips: (count: string) => `${count} grâce aux clips de fan`,
    streams: (count: string) => `${count} grâce aux directs`,
    brought: "Joueurs amenés",
    payout: "Payé aux créateurs",
    most: "Qui a amené le plus de joueurs",
    who: "On compte les joueurs qui découvraient le jeu quand ils ont appuyé sur Jouer dans le clip ou le direct d'un créateur. Ils ont 30 jours pour jouer au moins 15 minutes en tant que membres payants.",
    howShared:
      "Si les clips ou les directs n'ont amené personne un mois donné, leur part va à l'autre côté. Si aucun des deux n'a amené quelqu'un, elle reste à ton studio.",
    limited: (part: string) =>
      `Tu as perdu de l'argent ailleurs ce mois-ci, donc les créateurs reçoivent au plus ${part} de tout ton mois.`,
    game: "Un jeu",
    title: "Cagnotte des créateurs",
    off: "Désactivée",
    split: "Comment elle se partage",
    half: "Moitié-moitié",
    parts: (clips: string, streams: string) => `Clips de fan ${clips} · directs ${streams}`,
    wants: (name: string) => `${name} veut changer la cagnotte des créateurs`,
    first:
      "Elle est prise en premier, avant que chacun reçoive sa part. Rien ne change tant que tout le monde n'a pas dit oui.",
    from: (day: string) => `À partir du ${day}`,
    now: "Maintenant",
    wanted: "Demandé",
    starts: (day: string) => `Commence le ${day} si tout le monde dit oui ce mois-ci.`,
    shares: (day: string) => `Parts à partir du ${day}`,
    before: (day: string, part: string) => `À partir du ${day}, ${part} vont d'abord à la cagnotte des créateurs.`,
    stops: (day: string) => `Désactivée à partir du ${day}. Les créateurs gardent ce qu'ils ont gagné jusque-là.`,
    agreed: (day: string) => `Tout le monde a dit oui à ce changement à partir du ${day}.`,
    waiting: (names: string) => `Demandé · en attente de ${names}`,
    no: (name: string) => `Tu as dit non. Rien ne change, et ${name} voit ta réponse.`,
    refused: (names: string) => `C'est non pour ${names}, donc rien ne change.`,
    again: (day: string) => `Tu pourras redemander le ${day}.`,
    ended:
      "Ta dernière demande est terminée. Elle n'a rien changé. Une demande se termine après 7 jours, quand tu la retires, ou quand on ne peut plus demander à quelqu'un qui en fait partie.",
  },
  shares: {
    title: "Qui reçoit une part",
    row: (name: string, now: string) => `${name} · maintenant ${now}`,
    fresh: (name: string) => `${name} · nouvelle part`,
    you: "Toi",
    agreed: "Tout le monde a dit oui à ces parts. Pour les changer, il faut à nouveau le oui de tout le monde.",
    soon: (day: string) => `Tout le monde a dit oui. Ces parts commencent le ${day}. D'ici là, les anciennes restent.`,
    // An ask that is open while agreed shares haven't started yet.
    both: (day: string) =>
      `Les parts acceptées par tout le monde commencent le ${day}, et celles-ci attendent le oui de tout le monde.`,
    alone: "Juste toi pour l'instant.",
    aloneGo: "Partager l'argent",
    change: "Changer les parts",
    see: "Voir la demande",
    asked: (names: string) => `Demandé · en attente de ${names}`,
    oldStay,
    // An ask that waits for the reader. It's the first row on Money.
    wants: (name: string) => `${name} veut changer les parts`,
    wantsLine: "Tout le monde doit dire oui",
    look: "Regarder",
    saidYes: "Tu as dit oui",
    saidNo: "Tu as dit non",
    // For whoever asked. It never says which of the two it was, or why someone can't be in it.
    ended:
      "Ta dernière demande est terminée. Elle n'a rien changé. Une demande se termine quand tu la retires, ou quand on ne peut plus demander à quelqu'un qui en fait partie.",
    // Who can see what on the public page: `now` and `later` put `who` and `what` in one sentence.
    seen: {
      anyone: "tout le monde",
      friends: (studio: string) => `pour l'instant, seulement les amis ${de(studio)}`,
      each: "la part de chacun",
      named: "ton nom et ta part",
      share: "ta part",
      now: (who: string, what: string, studio: string) =>
        `Qui peut voir ${what} sur la page d'argent ${de(studio)} : ${who}. Les montants n'y sont jamais.`,
      later: (who: string, what: string, studio: string) =>
        `${studio} aura une page d'argent quand un de ses jeux sera sorti et que sa propre page sera en ligne. Qui pourra y voir ${what} : ${who}. Les montants n'y sont jamais.`,
      // For someone under 18 who is asked.
      member: `Tu y apparais comme « ${teamMember} », pas sous ton nom.`,
    },
  },
  // How you're paid. None of it shows while nobody can be paid.
  ways: {
    title: "Comment on te paie",
    line: "Choisis un moyen. Un changement fait avant le 10 compte pour le jour de paiement de ce mois-là.",
    bank: (end: string) => `Virement vers ta banque (finit par ${end})`,
    wallet: (end: string) => `USDC vers ton portefeuille (finit par ${end})`,
    here: "Ta part va ici. C'est Coinflow qui l'envoie.",
    said: "Ta banque a refusé le paiement",
    change: "Changer",
    cash: "Virement",
    usdc: "En USDC",
    toBank: (end: string) => `Vers ta banque (finit par ${end})`,
    toWallet: (end: string) => `Vers ton portefeuille (finit par ${end})`,
    noBank: "Pas encore de banque",
    noWallet: "Pas encore de portefeuille",
    noWalletTitle: "Pas encore de portefeuille USDC",
    noWalletLine: "Ajoutes-en un d'abord.",
    addBank: "Ajouter une banque",
    addWallet: "Ajouter un portefeuille",
    changeBank: "Changer la banque",
    changeWallet: "Changer le portefeuille",
    set: (day: string, way: string, next: string) =>
      `Pour le ${day}, c'est déjà fixé : ${way}. Un changement fait maintenant commence le ${next}.`,
    next: "Ton prochain paiement",
    inBank: (amount: string) => `${amount} sur ta banque`,
    inUsdc: (amount: string) => `${amount} en USDC`,
    nothing: "Encore rien : ta part attend une banque ou un portefeuille",
    // How a payday that is already set is made, inside `set`.
    setBank: "virement vers ta banque",
    setWallet: "USDC vers ton portefeuille",
    walletSaid: "Ton paiement n'est pas arrivé dans ton portefeuille",
    save: "Enregistrer",
    saving: "Enregistrement",
    failed: didntSave,
    saved: (day: string) => `C'est enregistré. On te paie comme ça à partir du ${day}.`,
  },
  // These three messages also appear on Money or a statement. The rest of each group lives in ../moneypages.
  add: { gone: "Ta session est fermée, donc rien n'a été enregistré. Connecte-toi, puis réessaie." },
  answer: { stuck: "Quelqu'un dans cette demande est en train de fermer son compte, donc elle ne peut pas aboutir." },
  tax: { done: "Formulaire fiscal rempli" },
  fans: {
    title: "Amène un fan",
    go: "Ton lien",
    line: (studio: string) =>
      `Quand quelqu'un rejoint Ruken avec ton lien, la moitié de ce que cette personne ajoute à la cagnotte des auteurs va à ${studio} pendant 12 mois, quels que soient les jeux auxquels elle joue.`,
    row: "Partage ton lien.",
    beta: "Les fans qui s'inscrivent maintenant comptent dès leur premier paiement.",
    link: "Ton lien",
    share: "Partager ton lien",
    shareName: "ton lien",
    message: (studio: string) => `Rejoins Ruken avec le lien ${de(studio)}`,
    address: (handle: string) => `ruken.io/join/@${handle}`,
    none: "Pas encore de fans",
    noneLine: "Mets ton lien là où sont tes joueurs : ta page itch.io, tes vidéos, tes publications.",
    noGame: "Ton lien marche une fois qu'un de tes jeux est sorti et que ta propre page est en ligne.",
    brought: "Fans que tu as amenés",
    count: fans,
    from: "avec ton lien",
    inMonth: (amount: string, month: string) => `${amount} en ${month}`,
    months: "Mois par mois",
    ends: "Fin des 12 mois du premier fan",
    ended: (n: number) =>
      counts(n, {
        one: "Ça compte encore · les 12 mois de # fan sont finis",
        other: "Ça compte encore · les 12 mois de # fans sont finis",
      }),
    rule: "Ça vient de la cagnotte des auteurs, jamais du fan. Une personne qui était déjà membre ne compte pas.",
    who: "Tu vois combien se sont inscrits, jamais qui.",
  },
  // One line each, on pages that have words of their own.
  home: {
    title: "Argent",
    none: "Pas encore d'argent",
    soFar: (month: string, amount: string) => `${capital(month)} jusqu'ici : ${amount}`,
    asked: "Des parts attendent ta réponse",
  },
} satisfies MoneyWords;

export { connection, didntSend, isItYours, nobodyPays, taxFirst, teamMember };
