import type { ActionWords } from "./shape.ts";

/** "de" before a name: "de Marie", "d'Alice". */
const de = (name: string) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(name) ? `d'${name}` : `de ${name}`);

export const words = {
  taste: {
    title: "Plus ou moins de jeux comme ça ?",
    genre: "Le genre",
    mood: "L'ambiance",
    stopLine: "Il n'apparaîtra plus dans ton fil.",
    gone: "Tu ne verras plus ce jeu dans ton fil.",
    game: "Ce jeu",
    maker: "L'auteur",
    more: "Plus",
    less: "Moins",
    report: "Signaler ce jeu",
    stop: "Ne plus me montrer ce jeu",
    notLearning: "Ton fil n'apprend pas en ce moment.",
  },
  followed: {
    empty: { title: "Pas encore d'auteurs", line: "Suis un auteur et ses jeux s'afficheront ici." },
    end: { title: "C'est tout pour tes auteurs", line: "Tu as vu tous les jeux des auteurs que tu suis." },
    back: "Retour à Nouveau",
  },
  unfollowed: (name: string) => `Tu ne suis plus ${name}`,
  /** After a press made as a studio. */
  as: {
    like: (name: string) => `Aimé en tant que ${name}`,
    save: (name: string) => `Enregistré en tant que ${name}`,
    follow: (name: string) => `Suivi en tant que ${name}`,
  },
  wishlist: (game: string) => `On te préviendra à la sortie ${de(game)}`,
  removed: "Retiré de ta liste de souhaits",
  updates: (game: string) => `Les nouveautés ${de(game)} arriveront dans ta boîte de réception`,
  stopped: (game: string) => `Plus de nouveautés sur ${game}`,
  // Ask us to look again. The card itself is in the shared words.
  lookAgain: {
    asked: "On va regarder à nouveau. On te préviendra dans ta boîte de réception.",
    kept: "On a regardé à nouveau. Notre décision ne change pas.",
    later: "Tu as demandé trop de réexamens aujourd'hui. Réessaie demain.",
    gone: "Ça a changé pendant que tu écrivais. Rouvre cette page pour voir où ça en est.",
  },
  failed: "Ça ne s'est pas enregistré",
} satisfies ActionWords;
