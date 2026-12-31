import type { SentBackWords } from "./shape.ts";

/** "de" before a name: "de Marie", "d'Alice". */
const de = (name: string) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(name) ? `d'${name}` : `de ${name}`);

export const words = {
  game: {
    name: {
      rude: "On ne peut pas afficher ce nom sur Ruken. Il est grossier. Choisis-en un autre.",
      not_this_game: "Ce nom est celui d'un autre jeu. Choisis le tien.",
    },
    one_line: {
      rude: "On ne peut pas afficher cette ligne sur Ruken. Elle est grossière. Écris-en une autre.",
      not_this_game: (name: string) => `Cette ligne ne parle pas de ton jeu. Dis ce qu'est ${name}.`,
    },
    files: {
      wont_start: "Ton jeu n'a pas démarré chez nous. Corrige-le sur GitHub, puis renvoie-le.",
      breaks: "Ton jeu a cessé de marcher pendant qu'on y jouait. Corrige-le sur GitHub, puis renvoie-le.",
      past_limit: "Ton jeu est trop chargé pour Ruken. Enlève quelques fichiers sur GitHub, puis renvoie-le.",
      pornography: "Ruken n'accepte pas la pornographie.",
      gambling: "Les jeux d'argent ne sont pas autorisés sur Ruken.",
      ads: "Les jeux sur Ruken ne peuvent pas avoir de pub. Enlève-la sur GitHub, puis renvoie ton jeu.",
      not_good_enough: (name: string) =>
        `${name} marche, mais n'est pas encore assez bon pour Ruken. Change d'abord ceci :`,
      someone_elses: (name: string) =>
        `${name} utilise le travail de quelqu'un d'autre. Retire-le ou obtiens la permission, puis renvoie-le. Voici ce qu'on a vu :`,
    },
    plays_on: {
      needs_keyboard: (name: string) =>
        `${name} a besoin d'un clavier. Ajoute des commandes tactiles, ou retire l'écran tactile de la liste.`,
    },
    upright_video: {
      sideways: "Elle est tournée sur le côté. Remets-la à l'endroit.",
      not_this_game: (name: string) => `Elle montre un autre jeu. Ajoute une vidéo ${de(name)}.`,
      too_dark: "Elle est trop sombre, on ne voit rien. Refais-la, plus claire.",
    },
    age_rating: {
      wrong_age: (name: string) => `On pense que ${name} s'adresse à des joueurs plus âgés. Choisis à nouveau.`,
    },
    other_websites: {
      not_listed: "Ton jeu utilise un site web qui n'est pas dans ta liste. Ajoute-le.",
    },
    about: {
      rude: "On ne peut pas afficher ce texte sur Ruken. Il est grossier. Réécris-le.",
      not_this_game: (name: string) => `Ce que tu as écrit ne parle pas de ton jeu. Dis ce qu'est ${name}.`,
      ads: (name: string) => `Enlève les liens et la pub de ce que tu as écrit sur ${name}.`,
    },
    kind: {
      wrong_kind: (name: string) =>
        `Pour nous, ${name} ne ressemble pas à ce genre de jeu. Choisis celui qui convient le mieux.`,
      wrong_tags: (name: string) => `Une partie de tes choix ne convient pas à ${name}. Ne garde que ce qui convient.`,
    },
    facts: {
      languages: (name: string) =>
        `On n'a pas trouvé toutes les langues que tu as choisies dans ${name}. Ne garde que celles du jeu.`,
      players: (name: string) => `${name} ne se joue pas comme tu l'as dit. Choisis comment on y joue vraiment.`,
      flashing_lights: (name: string) =>
        `${name} a des lumières clignotantes. Dis-le, pour que les joueurs le sachent.`,
      wrong_facts: (name: string) => `Un de tes choix n'est pas vrai pour ${name}. Ne garde que ce qui est vrai.`,
    },
    pictures: {
      not_this_game: (name: string) =>
        `Tes images doivent montrer ${name} en action. Ajoute des images du jeu lui-même.`,
      not_allowed: "Quelque chose dans tes images n'est pas autorisé sur Ruken. Enlève-le et ajoute une autre image.",
    },
    release: {
      wrong_day: (name: string) => `Choisis le jour de sortie ${de(name)}.`,
    },
    updates: {
      not_this_game: (name: string) => `Écris ce qu'il y a de nouveau dans ${name}.`,
    },
    page_look: {
      not_allowed: "On ne peut pas afficher cette bannière sur Ruken. Choisis-en une autre.",
    },
  },
  listing: {
    extra: {
      rude: "On ne peut pas afficher ça sur Ruken. C'est grossier. Change-le.",
      not_this_game: (name: string) => `Ça ne parle pas de ${name}. Dis ce que c'est dans ton jeu.`,
      stays_locked: "On l'a essayé et il est resté verrouillé. Corrige ton jeu, puis renvoie-le.",
      never_locked: "Les joueurs peuvent l'utiliser sans l'acheter. Verrouille-le dans ton jeu, puis renvoie-le.",
      not_as_said: "Ce que reçoivent les joueurs n'est pas ce que tu as écrit. Change le texte ou ton jeu.",
      wrong_picture: "L'image ne montre pas ce que reçoivent les joueurs. Choisis-en une autre.",
    },
    achievement: {
      never_comes:
        "On a fait ce qu'il fallait et ton jeu ne nous a rien dit. Vérifie le code dans ton jeu, puis renvoie-le.",
      cant_be_earned: "On n'a pas pu obtenir celui-ci. Assure-toi que les joueurs peuvent l'obtenir, puis renvoie-le.",
      not_how: "Ton texte ne dit pas comment l'obtenir. Dis ce que le joueur doit faire.",
    },
    language: {
      says_other: "Une partie ne dit pas la même chose que ton texte en anglais. Relis chaque ligne et corrige-la.",
      hard_to_read: "Une partie est difficile à lire. Relis-la avec quelqu'un qui parle cette langue, puis renvoie-la.",
      other_language: "Une partie est dans une autre langue. Écris chaque ligne dans celle que tu as ajoutée.",
    },
    edition: {
      wont_play: "On n'a pas pu jouer à cette version. Corrige ses fichiers, puis renvoie-la.",
      other_game: (name: string) =>
        `Ce n'est pas ${name}. Une version, c'est le même jeu fait autrement. Ajoute un autre jeu à part.`,
      wrong_age:
        "Cette version contient des choses que tu ne nous as pas dites. Réponds à nouveau sur ce qu'elle contient.",
    },
  },
} satisfies SentBackWords;
