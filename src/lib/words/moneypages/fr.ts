// The pages and server replies that need more than Money and statements.
import { words as money, connection, didntSend, isItYours, nobodyPays, taxFirst, teamMember } from "../money/fr.ts";
import type { MoneyPageWords } from "./shape.ts";

/** "de" before a name or a month: "de mars", "d'avril". */
const de = (name: string) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(name) ? `d'${name}` : `de ${name}`);
const starts = "Les nouvelles parts commencent le mois après que tout le monde a dit oui.";
const feesFirst = "Les taxes et les frais de paiement sont retirés d'abord.";

export const words = {
  ...money,
  shares: {
    ...money.shares,
    edit: {
      title: "Changer les parts",
      line: (studio: string) => `Qui reçoit quoi de l'argent ${de(studio)}. ${starts}`,
      now: (percent: string) => `maintenant ${percent}`,
      share: (name: string) => `La part ${de(name)}, en pour cent`,
      add: "Ajouter une personne",
      address: "Son adresse Ruken",
      addGo: "Ajouter",
      remove: (name: string) => `Enlever ${name}`,
      right: "Le total fait 100 %",
      over: (total: number, off: number) => `Ça fait ${total} %. Enlève ${off}.`,
      under: (total: number, more: number) => `Ça fait ${total} %. Ajoute encore ${more}.`,
      instead:
        "Tu as déjà demandé. Si tu redemandes, la nouvelle demande prend la place de l'ancienne, et tous les autres doivent répondre à nouveau.",
      go: "Demander à tout le monde",
      sending: "Envoi",
      failed: didntSend,
    },
    waiting: {
      title: "En attente de tout le monde",
      yes: "Oui",
      none: "En attente",
      no: "A dit non",
      refused: (name: string) =>
        `${name} a dit non, donc les anciennes parts restent. Parles-en avec ${name}, puis redemande.`,
      back: "Retirer la demande",
      again: "Redemander",
      // Until the person who said no can be asked again.
      wait: (names: string, day: string) =>
        `C'est non pour ${names}, donc les anciennes parts restent. Tu pourras redemander le ${day}.`,
      againLine: "Si tu redemandes, tous les autres doivent répondre à nouveau.",
    },
    wrong: {
      whole: "Utilise des nombres entiers de 1 à 100.",
      nobody: "Tu ne peux pas ajouter cette personne. Vérifie l'adresse.",
      oneOf: "Tu ne peux pas ajouter l'une de ces personnes. Vérifie les adresses.",
      sum: "Le total des parts doit faire 100 %.",
      twice: "Cette personne est déjà dans la liste.",
      full: (most: number) => `Jusqu'à ${most} personnes peuvent partager l'argent d'un studio.`,
      same: "Ce sont les parts actuelles. Changes-en une d'abord.",
      open: "Quelque chose a changé dans ta dernière demande. Regarde-la d'abord.",
      many: "Tu as beaucoup changé les parts depuis une heure. Attends un peu, puis réessaie.",
      wait: (names: string, day: string) => `C'est non pour ${names}. Tu pourras redemander le ${day}.`,
      today: (names: string) => `Tu as déjà demandé à ${names} aujourd'hui. Tu pourras redemander demain.`,
      fresh: (most: number) =>
        `Tu peux demander à ${most} nouvelles personnes par jour. Enlève quelqu'un, ou demande demain.`,
      leaving:
        "Quelqu'un qui partage l'argent est en train de fermer son compte, donc les parts ne peuvent pas encore changer. Réessaie dans deux semaines.",
      pool: "Tu demandes déjà à tout le monde pour la cagnotte des créateurs. Attends les réponses, ou retire d'abord cette demande.",
      over: "Cette demande est terminée, donc ta réponse ne peut plus changer.",
      changed: "Quelqu'un vient de changer sa réponse. Regarde à nouveau avant de redemander.",
    },
  },
  // One ask, as each person in it reads it. Some have never made a game. `today` shows while nobody can be paid.
  answer: {
    title: (name: string) => `${name} veut changer les parts`,
    line: (studio: string) =>
      `Ça change qui reçoit une part de l'argent ${de(studio)}. Les nouvelles parts commencent le mois après que tout le monde a dit oui. D'ici là, rien ne change.`,
    what: (studio: string) =>
      `${studio} fait des jeux sur Ruken. Une part, c'est ta partie de l'argent que ces jeux rapportent.`,
    // The names of the list, and how a row is read out. Once the new shares count, or newer ones do, the first of the two isn't "now".
    list: "Les parts maintenant et après",
    listPast: "Les parts avant et après",
    from: (before: string, after: string) => `${before} → ${after}`,
    same: (percent: string) => `${percent}, pareil`,
    fromSaid: (before: string, after: string) => `maintenant ${before}, puis ${after}`,
    fromSaidPast: (before: string, after: string) => `avant ${before}, puis ${after}`,
    today: nobodyPays,
    lose: "Tu n'auras plus de part.",
    // Nobody can say yes to it, or ask again, until that person keeps their account after all.
    ...money.answer,
    yes: "Oui, c'est d'accord",
    no: "Non, ne rien changer",
    sending: "Envoi",
    failed: didntSend,
    saidYes: (names: string) => `Tu as dit oui. En attente de ${names}.`,
    saidNo: (name: string) => `Tu as dit non. Les anciennes parts restent, et ${name} voit ta réponse.`,
    change: "Changer ma réponse",
    agreed: (day: string) => `Tout le monde a dit oui. Ces parts commencent le ${day}.`,
    replaced: "Des parts plus récentes ont pris la place de celles-ci.",
    // For everyone in it, whoever took it back.
    gone: "Cette demande est terminée. Elle n'a rien changé.",
  },
  add: {
    title: "Où doit-on te payer ?",
    done: "Où on te paie",
    bank: "Une banque",
    wallet: "Un portefeuille USDC",
    bankLine:
      "C'est Coinflow qui paie et qui garde tes coordonnées bancaires. On garde les 4 derniers chiffres et le pays de ta banque.",
    form: "Le formulaire de Coinflow pour ta banque",
    // The bank's numbers are typed on Coinflow's own page, which opens inside ours.
    formLine: "Tu saisis tes coordonnées bancaires dans le formulaire de Coinflow. Il y vérifie aussi qui tu es.",
    open: "Ouvrir le formulaire de Coinflow",
    opening: "Ouverture",
    close: "Fermer le formulaire",
    noPad: "Tu ne peux pas utiliser de manette dans ce formulaire. Utilise l'écran tactile, une souris ou un clavier.",
    down: "Le formulaire de Coinflow ne s'est pas chargé. " + connection,
    checking: "Coinflow vérifie",
    unfinished:
      "Le formulaire de Coinflow n'est pas terminé, donc aucune banque n'a été enregistrée. Rouvre-le quand tu veux.",
    // The form was finished, and then Coinflow couldn't be asked which bank it was.
    notSaved: "On n'a pas pu joindre Coinflow, donc ta banque n'est pas encore enregistrée. Réessaie.",
    // The form gave a bank that a pay couldn't get to. Only the press uses it again.
    refused: "Cette banque a refusé le paiement la dernière fois. Ajoutes-en une autre, ou réessaie avec elle.",
    tryAgain: "Réessayer cette banque",
    walletRefused:
      "Un paiement n'est pas arrivé dans ce portefeuille la dernière fois. Ajoutes-en un autre, ou réessaie avec lui.",
    tryWallet: "Réessayer ce portefeuille",
    // The form gave a bank from before, and they chose another way after it.
    older: (end: string) =>
      `Avant, on te payait sur le compte bancaire qui finit par ${end}. Veux-tu qu'on recommence ?`,
    useIt: "Utiliser cette banque",
    ...money.add,
    walletLine:
      "On garde cette adresse pour pouvoir te payer. Les personnes de Ruken qui s'occupent du jour de paiement n'en voient que la fin.",
    usdc: "L'USDC est de l'argent numérique. 1 USDC est fait pour valoir 1 dollar américain.",
    twice: "Vérifie-la deux fois. L'argent envoyé à une mauvaise adresse ne peut pas revenir.",
    network: (network: string) => `Il faut un portefeuille USDC sur ${network}.`,
    address: "L'adresse de ton portefeuille USDC",
    walletWrong: "Cette adresse de portefeuille n'a pas l'air bonne. Vérifie-la, puis réessaie.",
    yours: isItYours,
    yes: "Oui, c'est le mien",
    no: "Non, le changer",
    saved: "C'est enregistré",
    bankFrom: (day: string, end: string) =>
      `À partir du ${day}, on te paie sur le compte bancaire qui finit par ${end}.`,
    walletFrom: (day: string, end: string) =>
      `À partir du ${day}, on te paie dans le portefeuille qui finit par ${end}.`,
    bankTax: (end: string) =>
      `Ta part ira sur le compte bancaire qui finit par ${end} une fois le formulaire fiscal reçu.`,
    walletTax: (end: string) =>
      `Ta part ira dans le portefeuille qui finit par ${end} une fois le formulaire fiscal reçu.`,
    told: "On te l'a dit aussi dans ta boîte du Studio.",
    finish: "Terminé",
    later: "Plus tard",
  },
  // Before a way to be paid is saved.
  sure: {
    title: "C'est bien toi ?",
    line: "Ça change l'endroit où va ton argent, donc on vérifie d'abord.",
    formLine: "Ce formulaire dit qui est payé, donc on vérifie d'abord.",
    yoursLine: "Ton oui nous permet de payer dans ce portefeuille, donc on vérifie d'abord.",
    password: "Ton mot de passe",
    code: (end: string) => `Les 6 chiffres envoyés par SMS au téléphone qui finit par ${end}`,
    // A phone number that may have a new owner gets no code. It goes to the email they pay with, or nowhere.
    emailCode: "Les 6 chiffres envoyés à ton e-mail",
    sent: "On a envoyé ton code.",
    sentAgain: "On a envoyé un nouveau code. Utilise le plus récent.",
    unsent: "On ne peut pas t'envoyer de code par SMS pour le moment. Utilise ton mot de passe.",
    empty: "Saisis d'abord ton mot de passe.",
    emptyCode: "Saisis d'abord les 6 chiffres.",
    checking: "Vérification",
    failed: "Ça n'a pas marché. " + connection,
    wrongPassword: "Ce n'est pas ton mot de passe. Réessaie.",
    wrongCode: "Ces chiffres ne correspondent pas. Réessaie.",
    text: "M'envoyer plutôt un code par SMS",
    texting: "Envoi du SMS",
    usePassword: "Utiliser plutôt mon mot de passe",
    noText: "On n'a pas pu t'envoyer de SMS. Réessaie, ou utilise ton mot de passe.",
    many: "Trop d'essais. Attends un peu, puis réessaie.",
    old: "Ça a pris un moment, donc on doit vérifier à nouveau.",
    go: "Continuer",
  },
  tax: {
    title: "Formulaire fiscal",
    line: "La loi dit qu'il nous le faut avant de te payer.",
    short: taxFirst,
    where: "Où paies-tu tes impôts ?",
    us: "Aux États-Unis",
    other: "Ailleurs",
    open: "Ouvrir le formulaire",
    form: "Le formulaire fiscal",
    safe: "Ruken ne voit jamais ton numéro fiscal.",
    said: "Où tu as dit payer tes impôts",
    // The form came back, and nobody has said yet that it is done. Also when the company couldn't be asked.
    notDone:
      "On ne nous a pas encore dit que le formulaire est rempli. Si tu l'as envoyé, reviens un peu plus tard. Sinon, rouvre-le.",
    down: "Le formulaire ne s'est pas chargé. " + connection,
    ...money.tax,
    doneLine: "Si quelque chose a changé, change-le ici.",
    change: "Changer",
    keep: "Ne rien changer",
    // A form that was opened to change a done one, and then closed or sent. Nobody tells Ruken which.
    kept: "Si tu n'as pas envoyé le nouveau formulaire, l'ancien reste.",
    goesOn: "Tes paiements ne s'arrêtent pas pendant la vérification d'un formulaire modifié.",
  },
  // On the join page, from one maker's link.
  join: {
    from: (maker: string) => `Tu rejoins Ruken avec le lien ${de(maker)}.`,
    line: (maker: string) =>
      `Une fois que tu paies un abonnement, la moitié de ce que tu ajoutes à la cagnotte des auteurs va à ${maker} pendant 12 mois. Ça ne te coûte rien de plus.`,
  },
  // Open to anyone. It never holds an amount.
  split: {
    title: (studio: string) => `Comment l'argent ${de(studio)} est partagé`,
    address: (handle: string) => `ruken.io/@${handle}/money`,
    line: (address: string) =>
      `Tout le monde peut voir cette page à l'adresse ${address}. Chaque studio qui a un jeu sorti et sa propre page en ligne en a une. Elle montre des parts, jamais des montants.`,
    pool: (part: string) =>
      `D'abord, ${part} vont à la cagnotte des créateurs, pour ceux dont les clips de fan et les directs amènent des joueurs. Le reste est partagé :`,
    // While the maker is under 18.
    lineFriends: (studio: string, address: string) =>
      `Pour l'instant, seuls les amis ${de(studio)} peuvent voir cette page à l'adresse ${address}. Chaque studio qui a un jeu sorti et sa propre page en ligne en a une. Elle montre des parts, jamais des montants.`,
    today: `${nobodyPays} Voici comment ça marche à partir du lancement.`,
    extra: "Quand tu achètes un extra",
    fees: feesFirst,
    ruken: "Ruken",
    play: "Quand des membres jouent",
    playLine:
      "La moitié de chaque abonnement, après les taxes et les frais de paiement, va dans la cagnotte des auteurs. La part de chaque membre va aux jeux auxquels il a joué, selon le temps passé sur chacun.",
    fan: "Un studio qui amène une nouvelle personne sur Ruken reçoit la moitié de ce que ce membre ajoute à la cagnotte, pendant 12 mois.",
    inside: (studio: string) => `Au sein ${de(studio)}`,
    member: teamMember,
  },
  inbox: {
    pool: (name: string) => `${name} veut changer la cagnotte des créateurs`,
    earned: (month: string) => `Ta paie de créateur : ${month}`,
    final: (month: string) => `Ton relevé ${de(month)} est définitif`,
    made: (studio: string, amount: string) => `${studio} · ${amount}`,
    paid: (amount: string) => `On t'a envoyé ${amount}`,
    paidBank: (end: string) => `Vers ta banque (finit par ${end}). Ta banque peut mettre un moment à l'afficher.`,
    paidWallet: (end: string) => `Vers ton portefeuille USDC (finit par ${end})`,
    bankNo: "Ta banque a refusé le paiement",
    walletNo: "Ton paiement n'est pas arrivé dans ton portefeuille",
    noLine: (amount: string) =>
      `Tes ${amount} sont en sécurité chez nous. Corrige ça, et ils partent au prochain jour de paiement où on peut te payer.`,
    noNext: "Corrige ça, pour que ton prochain paiement puisse arriver.",
    fix: "Corriger",
    changed: "L'endroit où on te paie a changé",
    changedBank: (end: string) =>
      `C'est maintenant le compte bancaire qui finit par ${end}. Ce n'est pas toi ? Change ton mot de passe maintenant, puis vérifie où va ton argent.`,
    changedWallet: (end: string) =>
      `C'est maintenant le portefeuille qui finit par ${end}. Ce n'est pas toi ? Change ton mot de passe maintenant, puis vérifie où va ton argent.`,
    confirm: isItYours,
    confirmLine: "On n'y envoie rien tant que tu n'as pas dit oui.",
    tax: "Ton formulaire fiscal est à corriger",
    taxLine: "On ne peut pas te payer tant qu'il n'est pas bon.",
    held: (amount: string) => `${amount} en attente pendant qu'on regarde`,
    heldPaid: (amount: string) => `On a regardé. ${amount} sont de retour dans ce qu'on te doit`,
    heldFake: (amount: string) => `On a regardé. ${amount} sont retournés dans la cagnotte des auteurs`,
    shares: (name: string) => `${name} veut changer les parts`,
    sharesLine: "Tout le monde doit dire oui",
    look: "Regarder",
    agreed: "Tout le monde a dit oui aux nouvelles parts",
    agreedLine: (studio: string, day: string) => `${studio} · à partir du ${day}`,
    answer: "Ruken a répondu à ta question d'argent",
    about: (month: string, line: string) => `Relevé ${de(month)} · ${line}`,
  },
  /** A computer someone lets use their Ruken: on the page where they say yes, and what an older one is told. */
  computer: {
    reads: "Il peut aussi voir ce que tu gagnes.",
    again:
      "Cet ordinateur ne peut pas encore voir ton argent. Pour qu'il le puisse, tape npx @ruken/cli sign-in et appuie sur Oui.",
  },
  /** On the delete card, for someone who is owed money or has earned some that isn't final. Never while nobody can be paid.
   *  `money` and `cant` promise no pay: for an account on hold, held money, a debt, and a check that failed. */
  leaving: {
    owed: (amount: string) => `On te doit ${amount}. On te paie d'abord, puis on supprime ton compte.`,
    earned: "Tu as gagné de l'argent qu'on n'a pas encore payé. On te paie d'abord, puis on supprime ton compte.",
    after: (day: string) =>
      `Tu peux changer d'avis avant le ${day}. Après, tes sauvegardes, tes avis et tout ce que tu as acheté disparaissent pour de bon.`,
    noWay: "Ajoute d'abord une banque ou un portefeuille, sinon on ne peut pas te payer.",
    add: "Choisir comment on te paie",
    ifNo: "Si ta banque refuse le paiement après ça, on ne peut pas te payer.",
    ifWalletNo: "Si l'adresse de ton portefeuille est fausse, on ne peut pas te payer.",
    taxFirst: "Remplis d'abord ton formulaire fiscal, sinon on ne peut pas te payer.",
    tax: "Ouvrir le formulaire fiscal",
    yoursFirst: "Dis d'abord que ton portefeuille est à toi, sinon on ne peut pas te payer.",
    yours: "Voir ton portefeuille",
    checkFirst: "Coinflow doit d'abord vérifier qui tu es, sinon on ne peut pas te payer.",
    check: "Ouvrir le formulaire de Coinflow",
    // Once they have asked, only an account they keep can do any of the four.
    keepFirst: "Pour faire ça, garde ton compte.",
    checking:
      "Coinflow vérifie qui tu es. Si la vérification réussit, on te paie d'abord, puis on supprime ton compte.",
    // The account goes then, paid or not: nothing keeps it longer.
    wait: (days: number) =>
      `Te payer peut prendre jusqu'à ${days} jours de plus. Après ça, ton compte disparaît, même si on n'a pas pu te payer.`,
    // For someone who is promised no pay, whose account still stays a while.
    late: (days: number) => `Supprimer ton compte peut prendre jusqu'à ${days} jours de plus.`,
    money: "Il y a ici de l'argent qu'on ne t'a pas payé.",
    cant: "On ne peut pas te payer pour le moment. Si tu supprimes ton compte, tu ne recevras peut-être pas cet argent.",
    young: "On ne peut pas te payer avant tes 18 ans. Si tu supprimes ton compte, on ne pourra pas te payer plus tard.",
    sharers: "Les personnes qui partagent l'argent de ton studio arrêtent alors d'en gagner aussi.",
  },
  // The page that stands in for Coinflow's form where the money is pretend. Real makers never see it.
  testForm: {
    title: "Formulaire de test",
    line: "Il remplace Coinflow tant que l'argent est fictif. Ne saisis pas de vraie banque.",
    end: "Les 4 derniers chiffres d'une banque inventée",
    story: "Ce qui arrive à un paiement",
    stories: { fine: "Il arrive", refused: "La banque refuse", "back-late": "Il revient plus tard" },
    check: "La vérification d'identité",
    checks: { passed: "Réussie", waiting: "Encore en cours", failed: "Pas réussie" },
    save: "Enregistrer la banque",
    only: "Envoyer seulement la vérification d'identité",
    leave: "Quitter le formulaire",
    wrong: "Saisis 4 chiffres.",
    taxLine: "Il remplace le formulaire fiscal tant que l'argent est fictif. Ne saisis pas de vrai numéro fiscal.",
    tax: "Ce qui arrive au formulaire",
    taxes: { done: "Il est rempli", fix: "Il est à corriger" },
    send: "Envoyer le formulaire",
  },
} satisfies MoneyPageWords;
