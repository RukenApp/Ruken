import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { TalkWords } from "./shape.ts";

const counts = countsIn("fr");

export const words = {
  title: "Discuter du jeu",
  start: "Lancer une discussion",
  all: (count: number) =>
    count === 1
      ? "Voir la discussion (1)"
      : counts(count, { one: "Voir # discussion", other: "Voir les # discussions" }),
  count: (count: number) => counts(count, { one: "# discussion", other: "# discussions" }),
  sortLabel: "Trier les discussions",
  stop: "Arrêter",
  empty: "Pas encore de discussions",
  tip: "Pose une question ou partage une astuce.",
  sorts: { busy: "Animées", newest: "Récentes", maker: "De l'auteur" },
  maker: "Auteur",
  pinned: "Épinglée",
  closed: "Fermée par l'auteur",
  closedBy: (name: string) => `${name} a fermé cette discussion. Plus de nouvelles réponses.`,
  players: (game: string) => `Les personnes qui jouent à ${game} peuvent répondre ici.`,
  replies: (count: number) => counts(count, { one: "# réponse", other: "# réponses" }),
  replying: (name: string) => `En réponse à ${name}`,
  more: (count: number, name: string) =>
    `Afficher ${counts(count, { one: "# autre réponse", other: "# autres réponses" })} à ${name}`,
  started: (when: string) => `commencée ${when}`,
  last: (when: string) => `dernière réponse ${when}`,
  signIn: "Se connecter pour répondre",
  reply: "Répondre",
  change: "Modifier",
  changed: "· modifiée",
  remove: "Supprimer",
  name: "Donne un nom à ta discussion",
  missing: "Donne d'abord un nom à ta discussion.",
  body: "Dis-en plus",
  bodyPlaceholder: "Pose une question, partage une astuce ou un moment drôle.",
  bodyHint: "Reste sympa. D'autres vont lire ça.",
  post: "Publier",
  posting: "Publication",
  failed: "Impossible de publier. Réessaie.",
  posted: "Ta discussion est en ligne",
  deleted: "Ta discussion est supprimée",
  hidden: "Ruken a retiré ce message.",
  question: "De quoi ça parle ?",
  postTalk: "Publier ma discussion",
  gone: "Cette discussion n'existe plus.",
  none: "Pas encore de réponses",
  edit: "Modifier ta discussion",
  save: "Enregistrer",
  cancel: "Annuler",
  signStart: "Se connecter pour lancer une discussion",
  playFirst: (game: string) => `Joue d'abord à ${game} pour lancer une discussion.`,
  write: "Écris une réponse",
  changing: "Modification de ta réponse",
  send: "Publier",
  share: "Partager",
  actionFailed: "Ça n'a pas marché. Réessaie.",
  ago: agoIn("fr", "à l'instant"),
} satisfies TalkWords;
