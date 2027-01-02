import type { ChangelogWordsShape } from "./shape.ts";

export const words = {
  title: "Journal des changements",
  intro: "Les nouveautés de Ruken, de la plus récente à la plus ancienne.",
  newsletter: "La newsletter de Ruken sur Substack",
  kinds: { new: "Nouveau", changed: "Changement", fixed: "Corrigé" },
  ways: { contact: "Nous écrire", studio: "Lire le guide des auteurs", rules: "Lire les règles de la maison" },
  changes: {
    wishlist: {
      title: "Ajoute un jeu à ta liste de souhaits avant sa sortie",
      line: "Appuie sur « Liste de souhaits » sur un jeu qui n'est pas encore sorti, et on te prévient le jour venu.",
    },
    early: {
      title: "Joue avant tout le monde",
      line: "Certains auteurs laissent tester leur jeu avant sa sortie. Demande-le sur la page du jeu, et on te prévient si tu es choisi.",
    },
    release: {
      title: "Choisis le jour de sortie de ton jeu",
      line: "Les auteurs peuvent choisir un jour de sortie. Une fois accepté, le jeu sort tout seul ce jour-là.",
    },
    useas: {
      title: "Utilise Ruken en tant que studio",
      line: "Suis, aime et enregistre au nom de ton studio, et lis sa boîte de réception. Ses Propriétaires et les personnes qui peuvent modifier peuvent le faire.",
    },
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
    search: {
      title: "Des jeux dans la recherche avant même de taper",
      line: "Reprends un jeu, découvre les nouveaux ou choisis un genre.",
    },
    followed: {
      title: "Un e-mail quand un auteur que tu suis a un nouveau jeu",
      line: "Tu peux désactiver ces e-mails dans les Réglages.",
    },
    preview: {
      title: "Vois ta page avant de l'enregistrer",
      line: "Elle montre tes couleurs pendant que tu les choisis et, si tu es auteur, ta bannière aussi.",
    },
    taps: {
      title: "Touche un clip deux fois pour l'aimer",
      line: "Sur un téléphone ou une tablette, deux touches rapides suffisent.",
    },
    signins: {
      title: "Un e-mail pour les nouvelles connexions",
      line: "Si quelqu'un se connecte à ton compte depuis un autre type d'appareil ou un autre pays, on t'écrit. L'e-mail te permet de choisir un nouveau mot de passe.",
    },
    rules: {
      title: "Les règles de la maison",
      line: "Lis ce qui est permis sur Ruken, et ce qui se passe si tu enfreins une règle.",
    },
    terms: {
      title: "Nouvelles Conditions et nouvelle page Confidentialité",
      line: "Tu peux lire les deux dans les huit langues.",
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
