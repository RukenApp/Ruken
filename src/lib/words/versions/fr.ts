import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { VersionWords } from "./shape.ts";

const counts = countsIn("fr");
const connection = "Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.";
const didntSend = "Ce n'est pas parti. " + connection;
const span = (days: number) =>
  days < 7
    ? counts(days, { one: "# jour", other: "# jours" })
    : days < 30
      ? counts(Math.floor(days / 7), { one: "# semaine", other: "# semaines" })
      : days < 365
        ? counts(Math.floor(days / 30), { other: "# mois" })
        : counts(Math.floor(days / 365), { one: "# an", other: "# ans" });
const ago = (days: number) => (days < 1 ? "aujourd'hui" : "il y a " + span(days));

export const words = {
  ago,
  zip: {
    computer: "Sur mon ordinateur",
    hint: "Dépose un .zip qui contient un index.html.",
    limit: "500 Mo au plus. Il doit démarrer dans un navigateur web.",
    pick: "Choisir un .zip",
    drop: "ou dépose-le ici",
    sending: (name: string) => `Envoi de ${name}`,
    progress: (sent: string, all: string) => `${sent} sur ${all}`,
    opening: "Ouverture…",
    stop: "Arrêter",
    done: "Envoyé. Il démarre.",
    change: "Changer",
    another: "En choisir un autre",
    retry: "Réessayer",
    failed: "Ce n'est pas parti",
    failedLine: connection,
    big: (size: string) => `Il fait ${size}`,
    bigLine: "Un jeu peut faire 500 Mo au plus. Réduis-le, puis choisis-le à nouveau.",
    refused: "On ne peut pas utiliser ce .zip",
    noIndex: "Il ne contient pas d'index.html. Mets index.html à la racine du .zip, puis choisis-le à nouveau.",
    notZip: "Choisis un fichier qui finit par .zip.",
    broken: "On n'a pas pu ouvrir ce .zip. Refais-le, puis choisis-le à nouveau.",
    locked: "Ce .zip a un mot de passe. Fais-en un sans mot de passe, puis choisis-le à nouveau.",
    link: (path: string) =>
      `${path} est un lien vers un autre fichier. Mets le fichier lui-même dans le .zip, puis choisis-le à nouveau.`,
    lfs: (path: string) =>
      `${path} est stocké avec Git LFS, donc le fichier lui-même n'est pas dans le .zip. Mets-y le fichier, puis choisis-le à nouveau.`,
    expired: "L'envoi a pris trop de temps. Choisis à nouveau le .zip.",
  },
  send: {
    title: "Nouvelle version",
    line: "Envoie tes derniers fichiers. Les joueurs gardent leur version tant qu'on n'a pas vérifié la nouvelle.",
    have: "Les joueurs ont",
    newest: (label: string) => `Le plus récent sur GitHub, devient ${label}`,
    ago: agoIn("fr", "à l'instant"),
    noGit: (label: string) =>
      `GitHub n'est pas connecté. Dépose un .zip qui contient un index.html. Il devient ${label}.`,
    git: "GitHub ne répond pas pour le moment. Tu peux quand même envoyer tes derniers fichiers.",
    post: "Annoncer dans les nouveautés",
    postLine: "À sa sortie, la page de ton jeu dira :",
    change: "Modifier le texte",
    postTitle: "Titre",
    body: "Ce qui est nouveau",
    letters: (n: number, of: number) => `${n} sur ${of} caractères.`,
    send: "Faire vérifier",
    sending: "Envoi…",
    retry: "Réessayer",
    failed: didntSend,
    needZip: "Choisis d'abord le .zip avec tes derniers fichiers.",
  },
  list: {
    title: "Les versions",
    line: "Toutes les versions que tu as envoyées. Essaies-en une, envoies-en une, ou reviens à une ancienne d'un seul geste.",
    send: "Envoyer la plus récente",
    tile: (label: string) => `Les joueurs ont la version ${label}`,
    tileNone: "Envoies-en une nouvelle, ou reviens en arrière",
    named: (label: string, name: string) => `${label} · « ${name} »`,
    first: (label: string) => `${label} · Première version`,
    live: "En ligne",
    waiting: "En attente de vérification",
    waits: (days: number) => `Envoyée ${ago(days)} · en attente de vérification`,
    has: (days: number, size: string) =>
      days < 1 ? `Les joueurs l'ont depuis aujourd'hui · ${size}` : `Les joueurs l'ont depuis ${span(days)} · ${size}`,
    before: (days: number, size: string) => `${ago(days)[0]!.toUpperCase()}${ago(days).slice(1)} · ${size}`,
    unused: (days: number, size: string) => `Envoyée ${ago(days)} · les joueurs ne l'ont jamais eue · ${size}`,
    sentBack: (days: number) => `À corriger · réponse ${ago(days)}`,
    again: "Renvoyer",
    try: "Essayer",
    back: "Revenir à celle-ci",
    forward: "Passer à celle-ci",
    one: "Une fois que tu envoies une nouvelle version, l'ancienne s'affiche ici pour que tu puisses y revenir.",
    note: "Les sauvegardes marchent toujours quand tu reviens en arrière. Chaque version est gardée un an.",
    askBack: (label: string) => `Revenir à la version ${label} ?`,
    askForward: (label: string) => `Passer à la version ${label} ?`,
    ask: (label: string, from: string, back: boolean) =>
      `Les joueurs reçoivent la version ${label} tout de suite. Elle a déjà été vérifiée, donc elle ne nous attend pas. Tu peux ${back ? "repasser" : "revenir"} à la version ${from} quand tu veux.`,
    yesBack: (label: string) => `Revenir à la ${label}`,
    yesForward: (label: string) => `Passer à la ${label}`,
    keep: (label: string) => `Garder la ${label}`,
    now: (label: string) => `Les joueurs ont de nouveau la version ${label}.`,
    failedBack: (label: string) => `Le retour n'a pas marché. Les joueurs ont toujours la version ${label}.`,
    failedForward: (label: string) => `Le changement n'a pas marché. Les joueurs ont toujours la version ${label}.`,
  },
  notReady:
    "Les joueurs ne peuvent pas récupérer cette version sans vérification. Envoie ses fichiers comme une nouvelle version.",
} satisfies VersionWords;
