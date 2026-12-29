import type { SendWords } from "./shape.ts";

export const words = {
  yourTurn: {
    sentBy: "De la part de",
    unseenLabel: "À toi, nouveau",
    empty: { title: "Tu n'as encore rien reçu", line: "Quand un ami t'envoie un jeu, il s'affiche ici." },
    end: { title: "C'est tout ce que tes amis ont envoyé", line: "Tu as vu tous les jeux que tes amis t'ont envoyés." },
    back: "Retour à Nouveau",
    remove: "Retirer",
    removeLabel: "Retirer de « À toi »",
    removed: "Retiré de « À toi »",
  },
  pick: "Choisis un ami ou plusieurs. Ils le verront dans « À toi ».",
  full: "Tu peux envoyer à 50 amis au plus à la fois.",
  undoing: "Annulation",
  loadingFailed: "Tes amis ne se sont pas chargés.",
  queued: "En attente d'une connexion.",
} satisfies SendWords;
