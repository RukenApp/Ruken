import type { RulesWords } from "./shape.ts";

export const words = {
  locale: "fr",
  title: "Règles de la maison",
  description: "Ce qui est permis sur Ruken, ce qui ne l'est pas, et ce qui se passe ensuite.",
  held: "Lire les règles de la maison",
  how: "Comment faire un signalement",
  short: [
    "Respecte les autres et protège les enfants.",
    "Ne partage que ce qui est à toi, et ne te fais passer pour personne.",
    "Si tu enfreins une règle, on peut retirer ce que tu as publié, mettre ton compte en pause ou le fermer.",
  ],
  parts: {
    kind: {
      title: "Respecte les autres",
      text: "Parle du jeu, pas de la personne. Pas d'insultes, de haine ni de menaces. Ne harcèle personne et ne pousse personne à se faire du mal.",
    },
    kids: {
      title: "Protège les enfants",
      text: "Jamais rien qui puisse nuire à un enfant. On ferme le compte et on le signale, comme la loi le demande.",
    },
    sexual: {
      title: "Rien de sexuel",
      text: "Pas de nudité ni de contenu sexuel dans les noms, les pages, les images, les clips ou les avis. Un jeu pour adultes l'indique sur sa page et vérifie l'âge avant.",
    },
    secret: {
      title: "Ce qui est privé reste privé",
      text: "Ne partage pas l'adresse, le numéro, les messages ou les images privées de quelqu'un. Ça vaut aussi pour les fausses images de vraies personnes.",
    },
    yours: {
      title: "Partage ce qui est à toi",
      text: "Publie seulement des jeux, des images et des textes que tu as créés ou que tu as le droit d'utiliser.",
    },
    real: {
      title: "Ne te fais passer pour personne",
      text: "Ne prétends pas être quelqu'un d'autre, un autre auteur ou Ruken.",
    },
    scams: {
      title: "Pas d'arnaques, pas de spam",
      text: "Pas de pièges, de liens dangereux ni de demandes de mot de passe. Ne publie pas la même chose encore et encore.",
    },
    fair: {
      title: "Joue franc jeu",
      text: "Pas de fausses parties ni de faux avis, et n'offre rien en échange d'un bon avis. N'entre pas de force dans Ruken ou dans le compte de quelqu'un.",
    },
    honest: { title: "Signale honnêtement", text: "Signale ce qui enfreint ces règles, pas ce qui ne te plaît pas." },
    after: {
      title: "Ce qui se passe si tu en enfreins une",
      text: "On peut retirer ce que tu as publié. La première fois, tu reçois un avertissement. La deuxième fois, ton compte est en pause 7 jours, et la troisième fois, 30 jours. Ensuite, il peut être fermé définitivement. Chacune cesse de compter au bout d'un an. Pour des menaces, une fraude ou un tort fait à un enfant, on peut fermer un compte tout de suite.",
    },
    again: {
      title: "Si on s'est trompés",
      text: "On te dit dans ta boîte de réception ce qu'on a décidé. Appuies-y sur « Demander un réexamen », une fois par décision.",
    },
    seen: {
      title: "Si tu vois quelque chose",
      text: "Signale le jeu ou la page. On ne dit jamais à personne qui a fait un signalement.",
    },
  },
} satisfies RulesWords;
