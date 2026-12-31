import { ADULT_AGE } from "../../account-rules.ts";
import type { CompanyWordsShape } from "./shape.ts";

const plays = "Une personne joue à chaque jeu avant sa sortie.";
const ages = `Ruken est ouvert à partir de ${ADULT_AGE} ans.`;
const floorFifty =
  "Floor Fifty : des coureurs qui rebondissent de plateforme en plateforme au-dessus d'une ville au crépuscule";

export const words = {
  /** Who looks at a game, said two ways as in ../makerpages/fr.ts. check.ts picks. */
  looks: {
    person: "Une personne joue à chaque jeu accepté. Aucun jeu ne sort sans ça.",
    ai: "Notre IA regarde d'abord et n'écarte que les cas évidents, comme un jeu qui ne démarre pas ou qui contient de la pub. Une personne joue à tout le reste.",
  },
  see: "Voir les jeux",
  join: "Rejoindre gratuitement",
  choose: "Comment on choisit",
  floorFifty,
  about: {
    title: "À propos - Ruken",
    description:
      "Ruken, c'est l'endroit où trouver des jeux rapides et amusants et y jouer directement dans ton navigateur.",
    headline: "C'est quoi, Ruken ?",
    intro: `Ruken, c'est l'endroit où trouver des jeux rapides et amusants et y jouer directement dans ton navigateur. ${plays}`,
    anyone: "Pas besoin d'être gamer.",
    ages,
    short:
      "Des jeux courts et réussis pour le bus, le canapé ou la pause. Regarde d'abord quelques secondes. Joue à ceux qui te plaisent. Cinq minutes ou une heure, et tu t'arrêtes quand tu veux.",
    /** The sentence from `looks` comes before `getsIn`. */
    picky: "Pourquoi on est exigeants",
    getsIn: "Seuls les bons jeux sortent. Être accepté, ça veut dire quelque chose.",
    who: "Qui fait les jeux",
    makers:
      "Les auteurs. Leurs jeux restent à eux. Ruken crée aussi huit jeux à lui. Quand ils sortiront, ils seront gratuits pour toujours, sans connexion.",
    forMakers: "Pour les auteurs",
    never: "Ce qu'on ne fait jamais",
    // Help says these four in the same words.
    nevers: [
      "Ruken n'a pas de pub.",
      "On ne vend pas tes données.",
      "Personne ne peut payer pour faire monter un jeu dans le fil.",
      "Tous les chiffres qu'on montre, comme les parties et les j'aime, viennent de vraies personnes.",
    ],
    open: "Développé au grand jour.",
    code: "La plus grande partie du code de Ruken est sur GitHub, et tout le monde peut la lire. Les parties qui choisissent ce qui passe dans ton fil et qui arrêtent les tricheurs restent privées.",
    seeCode: "Voir le code sur GitHub",
    github: "https://github.com/RukenApp/Ruken",
    close: "Viens voir par toi-même.",
  },
  news: {
    title: "Actualités - Ruken",
    headline: "Actualités",
    intro: "Les nouvelles de Ruken.",
    postTitle: (name: string) => `${name} - Ruken`,
    /** `main` is what each post's blue button says, and `more` its last link. posts.ts says where both go. */
    posts: {
      friends: {
        title: "Ta propre page, et des amis",
        line: "Suis quelqu'un qui te suit aussi, et vous êtes amis.",
        main: "Créer ta page",
        text: [
          "Tout le monde sur Ruken a maintenant une page, avec un nom, une image et une ligne de présentation. Tu peux retirer la tienne quand tu veux.",
          "Suis quelqu'un qui te suit aussi, et vous êtes amis. Les amis peuvent s'envoyer des jeux. Ils voient aussi à quoi tu joues, et tu peux désactiver ça dans les Réglages.",
          "Tu peux masquer ou bloquer n'importe qui. On ne le dit jamais à la personne.",
        ],
      },
      open: {
        title: "Ruken est ouvert",
        line: "Des jeux rapides et amusants dans ton navigateur, et une personne joue à chacun avant sa sortie.",
        main: "Voir les jeux",
        more: "Comment on choisit",
        text: [
          "Ruken est ouvert sur ruken.io. C'est l'endroit où trouver des jeux rapides et amusants et y jouer directement dans ton navigateur, sur ton téléphone, ta tablette ou ton ordinateur.",
          `${plays} Il n'y a pas de pub, et rien à télécharger.`,
          "Le premier jeu est Floor Fifty. Rebondis plus haut, fais la course avec les autres.",
          "S'inscrire est gratuit jusqu'au lancement, et on ne demande pas de carte.",
        ],
      },
      studio: {
        title: "Envoie ton jeu depuis le Studio",
        line: "Ajoute ton jeu étape par étape, essaie-le, puis fais-le vérifier.",
        main: "Envoyer ton jeu",
        more: "Lire le guide des auteurs",
        text: [
          "Les auteurs peuvent maintenant envoyer un jeu depuis le Studio. Il demande une chose à la fois : le nom de ton jeu, ses fichiers sur GitHub, des clips du jeu en action et ce qu'il contient.",
          "Tu peux d'abord essayer ton jeu, puis appuyer sur « Faire vérifier ». Rien ne sort tant qu'une personne n'y a pas joué. S'il y a quelque chose à corriger, le mot qu'on t'envoie dit quoi.",
        ],
      },
    },
  },
  press: {
    title: "Kit presse - Ruken",
    headline: "Kit presse",
    intro: "Notre nom, nos couleurs et nos écrans, prêts à l'emploi.",
    short: "Ruken en un paragraphe",
    copy: "Copier",
    paragraph: `Ruken est un site de jeux rapides et amusants. On trouve un jeu et on y joue directement dans son navigateur, sur téléphone, tablette ou ordinateur. ${plays} ${ages} Il n'y a pas de pub. Ruken est gratuit jusqu'au lancement. Ruken crée aussi huit jeux à lui. Quand ils sortiront, ils seront gratuits pour toujours, sans connexion.`,
    know: "Bon à savoir",
    facts: {
      name: { label: "Nom", text: "Ruken" },
      where: { label: "Où", text: "ruken.io" },
      since: "Ouvert depuis",
      first: { label: "Premier jeu", text: "Floor Fifty" },
      age: { label: "Âge", text: `${ADULT_AGE} ans et plus` },
      getsIn: "Comment un jeu est accepté",
      price: { label: "Prix", text: "Gratuit jusqu'au lancement" },
    },
    logo: "Logo",
    logos: {
      white: { get: "Logo blanc", alt: "Ruken en blanc" },
      green: { get: "Logo vert", alt: "Ruken en vert" },
      icon: { get: "Icône", alt: "L'icône de Ruken" },
    },
    colours: "Couleurs",
    /** By their names in src/lib/ui/tokens.css, which has their codes. */
    named: {
      felt: "Vert ardoise profond",
      "felt-raised": "Vert sombre",
      pay: "Bleu",
      "pay-light": "Bleu royal pâle",
      sage: "Vert bleuté",
      chalk: "Blanc",
    },
    screens: "Écrans",
    taken: (day: string) => `Pris sur ruken.io le ${day}`,
    shots: {
      "home-computer": {
        line: "La page d'accueil, sur un ordinateur",
        alt: "La page d'accueil sur un ordinateur, avec Floor Fifty comme choix de Ruken",
      },
      "feed-computer": {
        line: "Le fil, sur un ordinateur",
        alt: "Le fil sur un ordinateur, avec Floor Fifty à l'écran",
      },
      "game-computer": { line: "La page d'un jeu, sur un ordinateur", alt: "La page de Floor Fifty sur un ordinateur" },
      "maker-computer": {
        line: "La page d'un auteur, sur un ordinateur",
        alt: "La page de l'auteur de Floor Fifty sur un ordinateur",
      },
      "home-phone": {
        line: "La page d'accueil, sur un téléphone",
        alt: "La page d'accueil sur un téléphone, avec Floor Fifty comme choix de Ruken",
      },
      "feed-phone": { line: "Le fil, sur un téléphone", alt: "Le fil sur un téléphone, avec Floor Fifty à l'écran" },
      "game-phone": { line: "La page d'un jeu, sur un téléphone", alt: "La page de Floor Fifty sur un téléphone" },
      "maker-phone": {
        line: "La page d'un auteur, sur un téléphone",
        alt: "La page de l'auteur de Floor Fifty sur un téléphone",
      },
    },
  },
  licenses: {
    title: "Licences - Ruken",
    description: "Le code, les polices et les icônes faits par d'autres que Ruken utilise, et leurs licences.",
    headline: "Fait avec le travail des autres",
    intro:
      "Ruken est fait avec du code, des polices et des icônes que d'autres partagent. Merci à tous. Voici leurs noms et leurs licences.",
    site: {
      title: "Sur le site",
      text: "Ce que ton navigateur télécharge quand tu ouvres Ruken.",
      way: "Lire la liste du site",
    },
    computer: {
      title: "Dans l'appli pour ordinateur",
      text: "Ce que contient Ruken pour Windows, Mac et Linux.",
      way: "Lire la liste de l'appli pour ordinateur",
    },
    phone: {
      title: "Dans l'appli Android",
      text: "Ce que contient Ruken pour les téléphones Android.",
      way: "Lire la liste de l'appli Android",
    },
    code: {
      title: "Le code de Ruken",
      text: "La plus grande partie est sur GitHub, et tout le monde peut la lire. La licence qui s'y trouve dit ce que tu peux en faire.",
      way: "Voir le code sur GitHub",
    },
    names: {
      title: "Noms et logos",
      text: "Les noms et logos d'autres entreprises que tu vois sur Ruken leur appartiennent. Les voir ici ne veut pas dire qu'elles travaillent avec nous.",
    },
  },
} as const satisfies CompanyWordsShape;
