import type { PublicWordsShape } from "./shape.ts";

// The frame round every public page, and Home.
export const words = {
  skip: "Aller au contenu",
  menu: {
    name: "Menu principal",
    open: "Menu",
    close: "Fermer le menu",
    explore: "Explorer",
    home: "Accueil",
    choose: "Comment on choisit",
    makers: "Pour les auteurs",
    more: "Plus",
    help: "Aide",
    makerHelp: "Aide pour les auteurs",
    ruken: "Ruken",
    about: "À propos",
    news: "Actualités",
    press: "Kit presse",
    apps: "Télécharge les applis",
    smallPrint: "Les petites lignes",
    terms: "Conditions",
    privacy: "Confidentialité",
    cookies: "Cookies",
    agreement: "Contrat des auteurs",
  },
  join: {
    title: "Crée un compte gratuit",
    line: "Enregistre des jeux pour plus tard et suis les auteurs que tu aimes.",
    button: "Rejoindre gratuitement",
    signIn: "Se connecter",
  },
  back: "Retour au fil",
  closing: "Ruken, 2026. Les SMS ne viennent que de Ruken. On ne te demande jamais ton code.",

  // Home. Every line here is true today (2026-12-22-public-pages-design.md, part 7).
  home: {
    title: "Ruken - La console de tous les jours",
    description: "Des jeux rapides et amusants dans ton navigateur, et une personne joue à chacun avant sa sortie.",
    headline: "Des jeux rapides et amusants.",
    anywhere: "Joue partout.",
    played: "Une personne joue à chaque jeu avant sa sortie.",
    none: "Rien de bâclé. Pas de pub. Rien à télécharger.",
    choose: "Comment on choisit",
    watch: "Regarder le fil",
    today: "Choisi pour aujourd'hui",
    pick: "Notre choix",
    by: (maker: string) => `par ${maker}`,
    play: "Jouer",
    terms: "Connecte-toi pour jouer. Gratuit jusqu'au lancement, puis 9,99 $US par mois.",
    clip: (game: string) => `Un clip qui montre ${game} en action`,
    playClip: "Lire le clip",
    whyTitle: "Pourquoi on l'a choisi",
    whyBy: "Une personne de Ruken",
    // One text for each game's short name, in the owner's own words. With none, Home leaves the note out.
    why: {} as Readonly<Record<string, string>>,
    good: "On préfère te montrer un bon jeu que cent mauvais.",
    check: {
      person: "Une personne joue à chaque jeu accepté. Aucun jeu ne sort sans ça.",
      ai: "Notre IA regarde d'abord et n'écarte que les cas évidents, comme un jeu qui ne démarre pas ou qui contient de la pub. Une personne joue à tout le reste.",
    },
    send: "Envoie ton jeu",
    soon: {
      title: "Bientôt sur Ruken",
      mark: "Bientôt",
      line: "On crée huit jeux à nous. Quand ils sortiront, ils seront gratuits pour toujours, sans connexion.",
    },
    own: {
      "dust-bunny": "Un aspirateur minuscule, 30 secondes et une maison très poussiéreuse.",
      "night-market": "Combine des en-cas et sers les clients avant qu'ils partent.",
      "who-lives-where": "Lis les indices, mets chacun dans la bonne maison. Une partie par jour.",
      "rooftop-golf": "Joue au golf sur les toits de la ville. Un nouveau trou chaque jour.",
      "one-more-lap": "Appuie pour déraper, relâche pour te redresser, bats ton meilleur tour.",
      "still-water": "Lance, attends que ça morde et remplis un livre de poissons bizarres.",
      lamplighter: "Continue d'avancer. Ta lanterne combat l'obscurité.",
      "soup-of-the-day": "Joue des cartes dans la marmite et séduis des invités difficiles.",
    },
    cost: {
      title: "Ce que ça coûte",
      parts: [
        { when: "Jusqu'au lancement", price: "Gratuit", line: "Tous les jeux, avec un compte gratuit." },
        {
          when: "À partir du lancement",
          price: "9,99 $US par mois",
          line: "Ouvre tous les jeux des autres auteurs. Rien ne te sera facturé tant que tu n'ajoutes pas de moyen de paiement.",
        },
        {
          when: "Toujours",
          price: "Gratuit, sans connexion",
          line: "Les jeux que Ruken crée, quand ils sortiront. Sans compte ni abonnement, jamais.",
        },
      ],
    },
    apps: {
      title: "Télécharge les applis",
      line: "Ruken marche dans ton navigateur. Il y a aussi une appli, si tu préfères.",
    },
    promises: {
      label: "Ce qu'on promet",
      list: [
        { title: "Rien de bâclé", line: "Une personne joue à chaque jeu avant sa sortie." },
        { title: "Pas de pub", line: "Ni avant un jeu, ni pendant." },
        { title: "Rien à télécharger", line: "Joue sur ton téléphone, ta tablette ou ton ordinateur." },
        { title: "Tu as une manette ?", line: "Tous les jeux marchent avec." },
      ],
    },
  },
} as const satisfies PublicWordsShape;
