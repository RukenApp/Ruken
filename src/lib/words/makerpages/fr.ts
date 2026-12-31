import type { MakerPagesWordsShape } from "./shape.ts";

// Every `person` and `ai` pair is one thing said two ways, and check.ts picks.
const obvious = "n'écarte que les cas évidents, comme un jeu qui ne démarre pas ou qui contient de la pub.";
const restPlayed = "Une personne joue à tout le reste";
const asks = "Est-ce amusant ? Est-ce que ça marche ? Est-ce bien le jeu qu'on voit sur sa page ?";

const sent = {
  title: "L'auteur envoie son jeu",
  detail: "Avec des clips du jeu en action et des réponses sur ce qu'il contient.",
};
const decided = [
  { title: "Il sort, ou il est renvoyé", detail: "S'il est renvoyé, son auteur reçoit un mot qui dit pourquoi." },
  {
    title: "Chaque changement est vérifié aussi",
    detail: "Les joueurs gardent l'ancienne version pendant que l'auteur attend.",
  },
] as const;

const extrasToday = "Les extras ne sont pas encore ouverts.";
const paysToday = "Personne ne paie encore : Ruken est gratuit jusqu'au lancement.";
const feesFirst = "Les taxes et les frais de paiement sont retirés d'abord.";
const ownGames = "Les jeux de Ruken ne prennent rien dans la cagnotte des auteurs.";

export const words = {
  looks: {
    person: "Une personne joue à chaque jeu accepté. Aucun jeu ne sort sans ça.",
    ai: `Notre IA regarde d'abord et ${obvious} ${restPlayed}.`,
  },
  /** Stands in for a game's name in the notes makers get. */
  yourGame: "Ton jeu",
  choose: {
    title: "Comment on choisit - Ruken",
    description: "Comment un jeu arrive sur Ruken, et pourquoi certains sont renvoyés.",
    headline: "Aucun jeu n'entre sans qu'une personne y ait joué.",
    intro: "Ruken est exigeant. Tous les jeux ne sont pas acceptés. Être accepté, ça veut dire quelque chose.",
    see: "Voir les jeux",
    send: "Envoyer ton jeu",
    path: "Ce qui arrive à un jeu",
    steps: {
      person: [sent, { title: "Une personne y joue", detail: `Aucun jeu n'est accepté sans ça. ${asks}` }, ...decided],
      ai: [
        sent,
        { title: "Notre IA regarde d'abord", detail: `Elle ${obvious}` },
        { title: restPlayed, detail: asks },
        ...decided,
      ],
    },
    getsIn: "Ce qui fait accepter un jeu",
    reasons: [
      "Il est amusant. On a eu envie de rejouer.",
      "Il démarre, et il ne s'arrête pas en route.",
      "C'est un jeu, et c'est bien celui qu'on voit sur sa page.",
      "Il marche avec une manette.",
      "Son nom, ses textes et ses images sont à lui.",
      "L'âge indiqué est le bon.",
      "Il n'a ni pornographie, ni jeux d'argent, ni pub.",
    ],
    sentBack: "Ce qui fait renvoyer un jeu",
    notes: "Voici les mots que reçoivent les auteurs, tels quels.",
    notYet: "Quand il n'est pas encore assez bon",
    example: "Il ne se passe rien pendant la première minute, alors commence par le premier saut.",
    exampleNote: "La partie soulignée est un exemple. C'est la personne qui a joué au jeu qui l'écrit.",
    again: "Renvoyé, ce n'est pas la fin",
    fix: "Le mot dit quoi corriger. Corrige, puis renvoie ton jeu.",
    tools: "Peu importe comment il est fait",
    anyTools:
      "Les auteurs peuvent utiliser les outils qu'ils veulent, l'IA aussi. On juge le jeu, pas la façon dont il est fait. Et personne ne peut payer pour faire monter un jeu dans le fil.",
    close: "Regarde ceux qui sont acceptés.",
  },
  makers: {
    title: "Pour les auteurs - Ruken",
    description: "Mets ton jeu sur Ruken. Une personne joue à chaque jeu avant sa sortie.",
    headline: "Ton jeu, à côté de bons jeux.",
    intro: "Ruken est exigeant. Une personne joue à chaque jeu avant sa sortie, donc le tien est en bonne compagnie.",
    send: "Envoyer ton jeu",
    guide: "Lire le guide des auteurs",
    decides: "C'est une personne qui décide.",
    note: "S'il y a quelque chose à corriger, tu reçois un mot qui dit quoi.",
    noteTitle: "Un mot que reçoivent les auteurs",
    choose: "Comment on choisit",
    tools: "Fait avec l'IA ? Bienvenue. Bâclé ? Pas ici.",
    anyTools:
      "Utilise les outils que tu veux. On juge le jeu, pas la façon dont il est fait. S'il tourne dans un navigateur, tu peux l'envoyer.",
    engines: ["Three.js", "PixiJS", "Godot", "Unity", "Unreal", "GameMaker", "Bevy"],
    yours: "Ton jeu reste à toi.",
    keep: "Pas d'exclusivité. Garde-le aussi sur itch.io ou ailleurs. Tu peux le retirer de Ruken quand tu veux.",
    find: "Les joueurs le trouvent.",
    feed: "Les nouveaux jeux passent vers le haut du fil pour être vus. Les bons jeux montent parce que des gens y jouent. Personne ne peut payer pour faire monter un jeu dans le fil.",
    computer:
      "Le fil de Ruken sur un ordinateur : le clip de Floor Fifty remplit l'écran, avec son nom et un bouton Jouer",
    phone: "Le fil de Ruken sur un téléphone : le clip vertical de Floor Fifty, avec son nom et un bouton Jouer",
    pictures:
      "Le fil, sur un ordinateur et sur un téléphone. Ton clip remplit l'écran, et Jouer est juste là. Tout le monde peut regarder sans se connecter.",
    paid: "Deux façons de gagner de l'argent.",
    ways: [
      `Garde 70 % de chaque extra que tu vends. ${extrasToday}`,
      `La moitié de chaque abonnement va aux auteurs, partagée selon le temps de jeu. ${paysToday}`,
    ],
    fees: `${feesFirst} ${ownGames}`,
    /** Only where makers have links that bring them fans. */
    fan: "Amène un fan, et pendant ses 12 premiers mois, la moitié de sa part pour les auteurs est à toi, quels que soient les jeux auxquels il joue.",
    seePaid: "Voir comment on paie les auteurs",
    how: "Comment envoyer un jeu",
    join: { title: "Rejoins Ruken", detail: "Avec ton numéro de téléphone ou ton e-mail. C'est gratuit." },
    add: {
      title: "Ajoute ton jeu",
      detail:
        "Ouvre le Studio et ajoute les fichiers de ton jeu : un .zip de ton ordinateur, ou ton projet sur GitHub. Ajoute des clips du jeu en action.",
    },
    try: {
      title: "Essaie-le, puis envoie-le",
      detail: "Joues-y d'abord toi-même sur Ruken. Ensuite, appuie sur « Faire vérifier ».",
    },
    /** The sentence from `looks` comes before this one. */
    wait: { title: "Attends la réponse", detail: "Le Studio indique le prochain jour de décision." },
    out: {
      title: "Les joueurs le trouvent",
      detail: "Ton clip passe dans le fil, et ton jeu a son propre lien à partager.",
    },
    close: "Tu as créé un jeu ?",
  },
  /** The amounts beside each example are worked out in features/pages/makerpages/money.ts. */
  paid: {
    title: "Comment on paie les auteurs - Ruken",
    description: "Comment et quand Ruken paie les auteurs, avec des exemples.",
    headline: "La paie des auteurs, en toute clarté.",
    intro: `${paysToday} À partir du lancement, tu gardes 70 % de chaque extra que tu vends, et la moitié de chaque abonnement va aux auteurs, partagée selon le temps de jeu. ${feesFirst}`,
    extra: {
      title: "Quand quelqu'un achète un extra",
      line: "Tu reçois 70 % de ce qui reste après les taxes et les frais de paiement.",
      today: extrasToday,
      example: "Un exemple : il reste 10 $US après les taxes et les frais de paiement",
      parts: ["Toi, l'auteur", "Ruken"],
    },
    membership: {
      title: "Quand quelqu'un paie un abonnement",
      line: "La moitié va dans la cagnotte des auteurs. L'autre moitié fait tourner Ruken.",
      today: "Les abonnements commencent au lancement.",
      example: "Un exemple : 10 $US d'abonnements, après les taxes et les frais de paiement",
      parts: ["La cagnotte des auteurs", "Ruken"],
    },
    member: {
      title: "Où va la part d'un membre",
      line: "Aux jeux auxquels il a joué ce mois-là, selon le temps passé sur chacun.",
      example: "Un exemple : 5 $US dans la cagnotte, venus d'un seul membre qui a joué 10 heures",
      games: ["Jeu A", "Jeu B", "Jeu C"],
      played: (game: string, hours: number) => `${game}, ${hours} ${hours < 2 ? "heure" : "heures"} de jeu`,
      own: ownGames,
    },
    when: {
      title: "Quand on te paie",
      line: "À partir du lancement, chaque mois.",
      days: [
        { day: "La fin du mois", detail: "On additionne ce que tes jeux ont gagné." },
        { day: "Le 10", detail: "Ton relevé est définitif." },
        { day: "Le 15", detail: "On te paie, dès qu'on te doit 25 $US." },
      ],
    },
    asked: "Questions",
    questions: [
      {
        ask: "Y a-t-il de l'argent dans la cagnotte maintenant ?",
        answer: `Non. ${paysToday} Voici comment ça marche à partir du lancement.`,
      },
      {
        ask: "Les jeux de Ruken prennent-ils une part ?",
        answer: `Non. ${ownGames} Les autres auteurs se la partagent en entier.`,
      },
      {
        ask: "Les joueurs peuvent-ils se faire rembourser un extra ?",
        answer: "Non. Les extras ne sont pas remboursables, ils doivent donc marcher comme tu le dis.",
      },
      {
        ask: "Puis-je payer pour qu'on me voie plus ?",
        answer: "Non. Personne ne peut payer pour faire monter un jeu dans le fil.",
      },
    ],
    close: "Tout est écrit.",
    closeLine:
      "La façon dont on paie les auteurs est écrite noir sur blanc, et tout le monde peut la lire. Pas de formule secrète.",
    agreement: "Lire le contrat des auteurs",
  },
} as const satisfies MakerPagesWordsShape;
