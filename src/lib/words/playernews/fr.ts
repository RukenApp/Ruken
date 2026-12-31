import type { PlayerNewsWords } from "./shape.ts";

export const words = {
  locale: "fr",
  title: "Les e-mails qu'on envoie",
  line: (email: string) => `Choisis ce qu'on envoie à ${email}. Les e-mails sur ton compte arrivent toujours.`,
  kinds: {
    playtest: { title: "Tests", line: "Quand un auteur t'accepte" },
    wishlist: { title: "Ta liste de souhaits", line: "Quand un jeu de la liste sort" },
    follow: { title: "Auteurs que tu suis", line: "Quand l'un d'eux sort un nouveau jeu" },
  },
  failed: "Ça ne s'est pas enregistré. Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.",
  count: (on: number) => (on === 0 ? "Désactivés" : on === 1 ? "1 activé" : `${on} activés`),
  mail: {
    subject: "Des nouvelles de tes jeux sur Ruken",
    playtest: (game: string) => `Tu participes au test de ${game}`,
    wishlist: (game: string) => `${game}, dans ta liste de souhaits, est sorti`,
    follow: (game: string) => `Du nouveau d'un auteur que tu suis : ${game}`,
    hello: "Voici ce qu'il y a de nouveau.",
    change: "Pour choisir ce qu'on t'envoie par e-mail :",
    open: (game: string) => `Ouvrir ${game}`,
    pick: "Choisir ce qu'on t'envoie par e-mail",
  },
} satisfies PlayerNewsWords;
