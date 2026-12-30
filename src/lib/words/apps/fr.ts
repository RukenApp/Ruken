import type { AppsWordsShape } from "./shape.ts";

// Get the apps, while the apps come from Ruken alone and no store. The names of buttons are the device's own, in its own language.
export const words = {
  title: "Télécharge les applis - Ruken",
  description:
    "Installe Ruken sur ton ordinateur ou ton téléphone Android, ou mets-le sur l'écran d'accueil de ton iPhone.",
  headline: "Télécharge les applis",
  intro: "Ruken dans sa propre fenêtre, sans le navigateur autour. Les jeux et ton compte sont les mêmes.",
  download: "Télécharger",
  size: (megabytes: number, version: string) => `Version ${version}, ${megabytes} Mo`,
  after: "Et ensuite",
  other: "Pour un autre appareil",
  inApp: {
    title: "Tu es déjà dans l'appli.",
    line: "Ouvre ruken.io dans ton navigateur pour la télécharger sur un autre appareil.",
  },
  notYet: "Celle-ci n'est pas encore prête. Ruken marche dans ton navigateur, et il n'y manque rien.",
  play: "Voir le fil",
  why: "Pourquoi mon appareil m'avertit ?",
  whyLine:
    "Les Mac et les PC cherchent un certificat payant, et nous ne l'avons pas encore acheté. Android avertit pour toute appli qui ne vient pas d'une boutique. Télécharge les applis de Ruken seulement ici, sur ruken.io.",
  update: "Comment avoir une nouvelle version ?",
  updateLine:
    "L'appli montre ce qu'il y a sur ruken.io, donc presque tous les changements arrivent tout seuls. Quand l'appli elle-même change, télécharge-la de nouveau ici.",
  systems: {
    mac: {
      name: "Mac",
      own: "Ruken pour ce Mac",
      about: "Pour tous les Mac",
      steps: [
        { title: "Ouvre le fichier", detail: "Glisse Ruken dans Applications, puis ouvre-le depuis là." },
        {
          title: "Ton Mac dit qu'il ne peut pas vérifier Ruken",
          detail: "Ferme le message. Ne le mets pas à la corbeille.",
        },
        {
          title: "Ouvre Réglages Système, puis Confidentialité et sécurité",
          detail:
            "Descends jusqu'à Sécurité et clique sur Ouvrir quand même. Le bouton reste là environ une heure après ton essai.",
        },
        {
          title: "Ton Mac demande encore une fois",
          detail:
            "Dis oui, et entre le mot de passe de ton Mac s'il le demande. Ensuite, Ruken s'ouvre comme n'importe quelle appli.",
        },
      ],
    },
    windows: {
      name: "Windows",
      own: "Ruken pour ce PC",
      about: "Pour Windows 10 et 11",
      steps: [
        {
          title: "Ouvre le fichier",
          detail:
            "Windows peut dire qu'il a protégé ton PC. Clique sur Informations complémentaires, puis sur Exécuter quand même.",
        },
        { title: "Suis les étapes", detail: "À la fin, Ruken est dans ton menu Démarrer." },
        {
          title: "Pas de bouton Exécuter quand même ?",
          detail:
            "C'est que le Contrôle intelligent des applications est activé, et il bloque les nouvelles applis comme la nôtre. Laisse-le activé et utilise Ruken dans ton navigateur.",
        },
      ],
    },
    linux: {
      name: "Linux",
      own: "Ruken pour Linux",
      about: "Pour Ubuntu 24.04, Debian 13 et plus récent, sur un ordinateur Intel ou AMD",
      steps: [
        { title: "Ouvre le fichier", detail: "La logithèque de ton ordinateur l'ouvre. Clique sur Installer." },
        { title: "Ouvre Ruken", detail: "Il est avec tes autres applis." },
      ],
    },
    android: {
      name: "Android",
      own: "Ruken pour ce téléphone",
      about: "Pour Android 8 et plus récent",
      steps: [
        { title: "Ouvre le fichier", detail: "Ton téléphone peut demander si tu veux le garder. Dis oui." },
        {
          title: "Ton téléphone demande si ton navigateur peut installer des applis",
          detail: "Active l'autorisation, puis reviens en arrière.",
        },
        { title: "Touche Installer", detail: "Ruken est avec tes autres applis." },
        {
          title: "Ton téléphone l'a bloqué ?",
          detail:
            "Certains téléphones Galaxy le font. Laisse cette protection activée et utilise Ruken dans ton navigateur.",
        },
      ],
    },
    iphone: {
      name: "iPhone et iPad",
      own: "Ruken pour iPhone et iPad",
      about:
        "Il n'y a pas encore d'appli à télécharger, mais Ruken peut se mettre sur ton écran d'accueil comme une appli.",
      steps: [
        {
          title: "Ouvre ruken.io dans Safari",
          detail: "Touche Partager. Si tu ne le vois pas, touche d'abord le bouton …",
        },
        { title: "Touche Sur l'écran d'accueil", detail: "C'est plus bas dans la liste. Touche ensuite Ajouter." },
        { title: "Ouvre Ruken depuis ton écran d'accueil", detail: "Tu devras peut-être t'y connecter de nouveau." },
      ],
    },
  },
} satisfies AppsWordsShape;
