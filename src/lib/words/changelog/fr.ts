import type { ChangelogWordsShape } from "./shape.ts";

export const words = {
  title: "Journal des changements",
  intro: "Les nouveautés de Ruken, de la plus récente à la plus ancienne.",
  kinds: { new: "Nouveau", changed: "Changement", fixed: "Corrigé" },
  ways: { contact: "Nous écrire", studio: "Lire le guide des auteurs" },
  changes: {
    gamepads: {
      title: "Savoir si un jeu demande une manette",
      line: "La page du jeu te le dit avant que tu appuies sur Jouer. Le jeu démarre tout seul dès que la tienne est connectée.",
    },
    loading: {
      title: "Les gros jeux ont le temps de charger",
      line: "Quand un gros jeu charge encore, on te le dit maintenant, et Ruken l'attend.",
    },
    typing: {
      title: "La recherche pardonne les fautes de frappe",
      line: "Même avec une ou deux lettres fausses, la recherche trouve le jeu.",
    },
    contact: {
      title: "Une nouvelle page de contact",
      line: "Pose une question ou parle-nous d'un problème. Pas besoin de compte.",
    },
    adults: {
      title: "Pour l'instant, Ruken est réservé aux 18 ans et plus",
      line: "Il faut avoir 18 ans ou plus pour créer un compte. Si tu es plus jeune et que tu en as déjà un, il est bloqué jusqu'à tes 18 ans. Rien de ce qu'il contient n'est supprimé.",
    },
    command: {
      title: "Utiliser Ruken depuis un terminal",
      line: "Cherche, enregistre des jeux et occupe-toi des tiens en tapant au clavier. Commence avec npx @ruken/cli.",
    },
    iphone: {
      title: "Les clips restent à l'écran sur iPhone",
      line: "Le fil ne devient plus noir quand tu le quittes. Quand tu reviens, le clip reprend là où il en était.",
    },
    japan: { title: "Les inscriptions sont ouvertes au Japon", line: "Il faut un e-mail et avoir 18 ans ou plus." },
    beta: {
      title: "La bêta privée est ouverte",
      line: "Entre avec une invitation, ou inscris-toi sur la liste d'attente et on t'écrira quand ce sera ton tour. Tout le monde peut faire un tour.",
    },
    animations: {
      title: "Les pages bougent et les boutons répondent",
      line: "De petites animations montrent où tu vas. Tu peux les désactiver dans les Réglages.",
    },
    languages: {
      title: "Ruken parle huit langues",
      line: "Lis Ruken en anglais, en espagnol, en portugais du Brésil, en japonais, en coréen, en chinois simplifié, en français ou en russe.",
    },
    editions: {
      title: "Des jeux en plusieurs versions",
      line: "Les auteurs peuvent proposer plusieurs versions d'un jeu. Tu en choisis une quand tu appuies sur Jouer.",
    },
    teams: {
      title: "Créer des jeux en équipe",
      line: "Crée un studio, invite des gens et choisis ce que chacun peut faire.",
    },
    zip: {
      title: "Envoyer ton jeu en .zip",
      line: "Les fichiers d'un jeu peuvent venir de ton ordinateur, et plus seulement de GitHub. Tu peux aussi revenir à une version plus ancienne.",
    },
    trylink: {
      title: "Essayer ton jeu avec un lien",
      line: "Obtiens un lien qui ouvre ton jeu sur n'importe quel téléphone ou ordinateur avant de l'envoyer. Il marche pendant 7 jours.",
    },
    numbers: {
      title: "Plus de chiffres pour les auteurs",
      line: "Vois ce qui amène des joueurs à ton jeu, et comment marche chaque clip.",
    },
    oceania: {
      title: "Les inscriptions sont ouvertes en Australie et en Nouvelle-Zélande",
      line: "Il faut un e-mail et avoir 18 ans ou plus.",
    },
    email: { title: "S'inscrire avec un e-mail", line: "Plus besoin d'un numéro de téléphone pour rejoindre Ruken." },
    faster: {
      title: "Des pages plus rapides",
      line: "Ruken tourne maintenant tout près de sa base de données, et les pages s'ouvrent plus vite.",
    },
    page: {
      title: "Ta propre page",
      line: "Tout le monde sur Ruken a une page, avec un nom et une ligne de présentation. Tu peux retirer la tienne quand tu veux.",
    },
    open: {
      title: "Ruken est ouvert",
      line: "Des jeux rapides et amusants dans ton navigateur, et une personne joue à chacun avant sa sortie. Le premier est Floor Fifty.",
    },
    studio: {
      title: "Envoie ton jeu depuis le Studio",
      line: "Ajoute ton jeu étape par étape, essaie-le, puis fais-le vérifier.",
    },
  },
} satisfies ChangelogWordsShape;
