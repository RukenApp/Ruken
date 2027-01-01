import type { PickingWords } from "./shape.ts";

export const words: PickingWords = {
  file: {
    pick: "Choisis un fichier, ou dépose-le ici",
    drop: "Dépose-le ici",
    going: (percent: number) => `Envoi en cours, ${percent} %`,
    stop: "Arrêter",
    up: "C'est envoyé",
    failed: "L'envoi n'a pas marché.",
    another: "En choisir un autre",
    why: {
      tooLong: "Cette vidéo est trop longue. Choisis-en une de moins d'une minute.",
      tooShort: "Cette vidéo est trop courte. Choisis-en une de plus de 5 secondes.",
      tooBig: "Ce fichier est trop gros. Choisis-en un plus petit.",
      cantOpen: "On n'arrive pas à ouvrir ce fichier. Choisis-en un autre.",
      noIndex: "Ce .zip n'a pas d'index.html à la racine. Ajoutes-en un et choisis-le à nouveau.",
    },
  },
  crop: {
    smaller: "Réduire",
    bigger: "Agrandir",
    label: "Ton image",
    move: "Appuie dessus, puis déplace-la avec les flèches. Appuie à nouveau quand elle est bien placée.",
  },
  price: {
    youGet: (amount: string) => `Tu reçois environ ${amount}`,
    countries: "Voir le prix dans chaque pays",
  },
};
