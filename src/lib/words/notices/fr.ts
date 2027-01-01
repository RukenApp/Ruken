import { countsIn } from "../counts.ts";
import type { NoticesWords } from "./shape.ts";

const counts = countsIn("fr");

export const words = {
  locale: "fr",
  title: "Tes notifications",
  tile: "Choisis ce qu'on t'envoie par e-mail",
  back: "Studio",
  line: (email: string) =>
    `Tout reste dans ton Studio. Choisis ce qu'on envoie aussi à ${email}. C'est pour toi seulement, pas pour ton équipe.`,
  change: "Changer mon e-mail",
  none: "Ajoute d'abord ton e-mail. Ensuite, tu pourras choisir ce qu'on t'envoie.",
  add: "Ajouter mon e-mail",
  soon: "E-mail, dans l'heure",
  daily: "E-mail, une fois par jour",
  off: "Seulement dans ton Studio",
  failed: "Ça ne s'est pas enregistré. Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.",
  kinds: {
    help: "Un joueur a besoin d'aide",
    reports: "Ce qu'on a décidé sur des signalements",
    checks: "Ruken a vérifié quelque chose à toi",
    oks: "Un changement attend ton accord",
    playtesters: "Quelqu'un demande à tester",
    reviews: "Nouveaux avis",
    sales: "Ventes",
    team: "Quelqu'un a rejoint ton équipe",
    talks: "Nouvelles discussions",
  },
  mail: {
    subject: "Des nouvelles de ton Studio Ruken",
    hello: "Voici ce qu'il y a de nouveau.",
    lines: {
      help: (n: number, game: string) =>
        counts(n, {
          one: `# joueur a besoin d'aide avec ${game}.`,
          other: `# joueurs ont besoin d'aide avec ${game}.`,
        }),
      reports: (n: number) =>
        counts(n, {
          one: "Tu as # réponse de Ruken à propos d'un signalement.",
          other: "Tu as # réponses de Ruken à propos de signalements.",
        }),
      checks: (_n: number, name: string) => `Il y a des nouvelles de Ruken à propos de ${name}.`,
      oks: (_n: number, game: string) => `Quelqu'un a modifié ${game}, et ça attend ton accord.`,
      playtesters: (n: number, game: string) =>
        counts(n, { one: `# joueur demande à tester ${game}.`, other: `# joueurs demandent à tester ${game}.` }),
      reviews: (n: number, game: string) =>
        `${game} a ${counts(n, { one: "# nouvel avis", other: "# nouveaux avis" })}.`,
      sales: (n: number, game: string) =>
        `Tu as vendu ${counts(n, { one: "# extra", other: "# extras" })} dans ${game}.`,
      team: (n: number, studio: string) =>
        `${counts(n, { one: "# personne a", other: "# personnes ont" })} rejoint ${studio}.`,
      talks: (n: number, game: string) =>
        `${game} a ${counts(n, { one: "# nouvelle discussion", other: "# nouvelles discussions" })}.`,
    },
    change: "Pour choisir ce qu'on t'envoie par e-mail :",
    look: "Voir",
    pick: "Choisir ce qu'on t'envoie par e-mail",
    stop: "Ne plus recevoir ces e-mails",
  },
  cli: {
    noEmail: "Ajoute d'abord un e-mail sur ruken.io, dans les Réglages.",
    young: "C'est réservé aux personnes de 18 ans et plus.",
    missing: "On ne trouve pas ça.",
    pick: "Dis lequel, et on ou off.",
  },
} satisfies NoticesWords;
