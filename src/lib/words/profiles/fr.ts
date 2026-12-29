import { countsIn } from "../counts.ts";
import type { ProfileWords } from "./shape.ts";

const counts = countsIn("fr");

export const words = {
  /** Stands in for a name that is hidden. Everybody has one. */
  standIn: (n: number) => `Joueur ${n}`,
  makerPage: {
    edit: "Modifier la page", more: "Plus", links: "Liens", games: "Jeux", gameCount: (n: number) => n < 2 ? "Jeu" : "Jeux", team: "L'équipe", elsewhere: "Ailleurs", share: "Partager cette page",
    kinds: { label: "Présenter comme", member: "Membre", maker: "Auteur", creator: "Créateur" }, play: (game: string) => `Jouer à ${game}`,
    gone: "On ne trouve pas cette page", moved: "Elle a changé de place, ou elle a été retirée.", back: "Retour au fil",
    gameOn: (site: string) => `Un jeu sur ${site}`,
    title: "Donne un nom au lien.", titleLong: "Le nom d'un lien peut avoir 60 caractères au plus.",
    addressLong: "Cette adresse est trop longue.", https: "Un lien commence par https://",
    limit: "Tu peux avoir 30 liens au plus.", kind: "Choisis un type de lien.",
    unknown: "On n'a pas encore d'icône pour ce site. Ajoute-le comme lien.",
    sections: "Choisis chaque section une seule fois.",
    photoType: "Une photo est une image JPEG, PNG ou WebP.",
    photoLarge: (size: string) => `Cette photo fait ${size} Mo. Une photo peut faire jusqu'à 5 Mo.`,
    photoBad: "Ce fichier ne ressemble pas à une image. Enregistre-la en JPEG ou PNG et réessaie.",
    taken: "Celle-ci est déjà prise. Choisis-en une autre.", address: "Utilise de 3 à 30 lettres, chiffres, points ou traits d'union.",
    name: "Utilise de 1 à 40 caractères.", line: "Utilise 100 caractères au plus.", theme: "Choisis une des couleurs proposées.",
    confirm: "Saisis l'adresse de ta page.", missing: "On ne trouve pas ce lien.",
    sites: { steam: "Steam", itch: "itch.io", google: "Google Play", apple: "l'App Store", epic: "Epic Games", gog: "GOG" },
  },
  pageEditor: {
    title: "Ta page", back: "Retour", save: "Enregistrer", saving: "Enregistrement…", next: "Suivant",
    failed: "On n'a pas pu enregistrer ça. Réessaie.", see: "Voir ta page",
    opened: (count: number) => counts(count, { one: "Ouvert # fois.", other: "Ouvert # fois." }),
    rooms: { banner: "Bannière", sections: "Sections", address: "Adresse", name: "Nom", about: "À propos de toi", photo: "Photo", colours: "Couleurs", links: "Liens" },
    use: "Utiliser celle-ci", takeOff: "Retirer la bannière", saved: "C'est enregistré",
    sections: { links: "Liens", activity: "Ce que voient tes amis", reposts: "Reposts", reviews: "Avis", games: "Jeux" },
    questions: {
      banner: "Choisis une bannière pour ta page", sections: "Que met-on sur ta page ?",
      address: "Choisis l'adresse de ta page", name: "Quel nom afficher sur ta page ?", about: "Présente-toi en une ligne",
      photo: "Ajoute une photo à ta page", colours: "Choisis les couleurs de ta page", "take-down": "Retirer ta page ?",
    },
    address: (handle: string) => `ruken.io/@${handle}`,
    fanLink: "Ton lien « Amène un fan » change avec ton adresse. L'ancien lien ne marche plus, et si quelqu'un d'autre prend ton ancienne adresse, il compte pour cette personne. Partage donc ton nouveau lien.",
    photo: "Choisir une photo", another: "Choisir une autre photo", original: "Ruken", theme: (id: number) => `Wada ${id}`,
    previous: "Couleurs précédentes", more: "Plus de couleurs",
    range: (from: number, to: number, total: number) => `${from}–${to} sur ${total}`,
    add: "Ajouter un lien", change: "Modifier", hide: "Masquer", show: "Afficher", up: "Monter", down: "Descendre", remove: "Retirer",
    what: "Que doit dire le lien ?", where: "Où mène-t-il ?", label: "Nom du lien", kind: "Type de lien",
    kinds: { link: "Un lien", game_elsewhere: "Un jeu ailleurs", social: "Une petite icône, pour YouTube, Discord et autres" },
    takeDown: "Retirer", putBack: "Remettre en ligne", unlisted: "Ta page est retirée.",
    confirm: (handle: string) => `Tes jeux restent en ligne. Saisis @${handle} pour retirer ta page.`,
  },
  // A name or a line of theirs that we hid. They can pick a new one at once.
  hid: {
    waits: { row: "Masqué en attendant qu'une personne regarde", name: "On a masqué ton nom en attendant qu'une personne regarde. Tu peux en choisir un nouveau dès maintenant.", line: "On a masqué ta ligne de présentation en attendant qu'une personne regarde. Tu peux en écrire une nouvelle dès maintenant." },
    down: { row: "Retiré", name: "On a retiré ton nom. Tu peux en choisir un nouveau dès maintenant.", line: "On a retiré ta ligne de présentation. Tu peux en écrire une nouvelle dès maintenant." },
  },
  checks: {
    held: "En vérification", note: "Les joueurs ne la voient pas tant qu'une personne n'a pas regardé. Tu peux en choisir une autre dès maintenant.",
    refused: { photo: "On n'a pas pu utiliser ta nouvelle image", banner: "On n'a pas pu utiliser ta nouvelle bannière" },
    keeps: { photo: "Ton ancienne image reste.", banner: "Ton ancienne bannière reste." },
    another: { photo: "Choisir une autre image", banner: "Choisir une autre bannière" },
    link: "On n'a pas pu utiliser ce lien",
    linkReasons: {
      sexual: "Il mène à de la nudité ou du sexe.", violence: "Il mène à quelque chose de trop gore.", hateful: "Il mène à quelque chose de méchant ou haineux.",
      copied: "Il se fait passer pour quelqu'un d'autre.", unsafe: "Ce site n'est pas sûr.", scam: "C'est une arnaque ou ça demande des mots de passe.",
      other: "Il mène à quelque chose qu'on n'autorise pas.",
    },
    pictureReasons: {
      sexual: "Elle montrait de la nudité ou du sexe.", violence: "Elle était trop gore.", hateful: "Elle était méchante ou haineuse.",
      copied: "Elle appartenait à quelqu'un d'autre.", unsafe: "Elle pouvait être dangereuse pour les joueurs.", scam: "Elle ressemblait à une arnaque.",
      other: "Elle montrait quelque chose qu'on n'autorise pas.",
    },
  },
  // Said to a page's owner while Ruken has it down.
  takenDown: {
    title: "Ruken a retiré ta page", line: "Personne d'autre ne peut voir ta page.",
    reasons: {
      sexual: "Elle n'était pas adaptée aux enfants.", hateful: "Elle était méchante ou haineuse.", copied: "Elle se faisait passer pour quelqu'un d'autre.",
      scam: "Un lien menait à un endroit dangereux.", other: "Elle contenait quelque chose qu'on n'autorise pas.",
    },
  },
  pageReport: {
    title: "Signaler cette page", withdraw: "Retirer mon signalement", change: "Modifier le signalement",
    reasons: { sexual: "Elle n'est pas adaptée aux enfants", hateful: "Elle est méchante ou haineuse",
      copied: "Elle se fait passer pour quelqu'un d'autre", scam: "Un lien mène à un endroit dangereux" },
    failed: "Ton signalement ne s'est pas chargé.", kept: "On n'a pas pu retirer ton signalement.",
  },
} as const satisfies ProfileWords;
