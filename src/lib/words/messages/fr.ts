import type { MessageWords } from "./shape.ts";

// A text starts "Ruken:", and an email drops that. Each text keeps to GSM-7's letters (é, è, à, ù, but no ê, ô, ç or no-break
// space), so that it fits one text: that is why no text here has "?", a colon after a word, or a word like "arrêter".
export const words = {
  locale: "fr",
  letIn: {
    subject: "Ta place est prête",
    button: "Se connecter",
    body: (site: string) => `Ruken: ta place est prête. Connecte-toi et joue: ${site}/sign-in`,
  },
  onList: {
    subject: "Tu es sur la liste d'attente de Ruken",
    button: "Regarder les clips",
    body: (site: string) =>
      `Tu es sur la liste d'attente. On fait entrer les gens petit à petit, et on t'écrit par e-mail quand c'est ton tour. En attendant, tu peux regarder tous les clips : ${site}/feed`,
  },
  already: {
    subject: "Tu as déjà un compte Ruken",
    button: "Se connecter",
    body: (site: string) =>
      `Ruken: tu as déjà un compte Ruken. Connecte-toi, ou change ton mot de passe sur ${site}/sign-in`,
  },
  passwordChanged: {
    subject: "Ton mot de passe Ruken a changé",
    button: "Choisir un mot de passe",
    body: (site: string) =>
      `Ruken: mot de passe changé, tous tes appareils déconnectés. Si ce n'est pas toi, choisis-en un autre sur ${site}/forgot-password`,
  },
  deleting: {
    subject: "Ton compte Ruken va être supprimé",
    button: "Garder mon compte",
    body: (site: string) =>
      `Ruken: compte supprimé dans 14 jours. Pour le garder, connecte-toi avant : ${site}/sign-in`,
  },
  newSignIn: {
    subject: "Nouvelle connexion à ton Ruken",
    button: "Choisir un mot de passe",
    device: { phone: "Téléphone", tablet: "Tablette", computer: "Ordinateur" },
    body: (site: string, where: string) =>
      `Ruken: nouvelle connexion à ton compte (${where}). Pas toi? Change de mot de passe: ${site}/forgot-password`,
  },
  signInPaused: {
    subject: "La connexion à Ruken est en pause",
    button: "Choisir un mot de passe",
    body: (site: string) =>
      `Ruken: trop de mots de passe faux, connexion en pause pendant une heure. Pas toi? Change de mot de passe: ${site}/forgot-password`,
  },
  phoneChanged: {
    subject: "Ton numéro de téléphone Ruken a changé",
    body: (site: string) =>
      `Ton numéro de téléphone Ruken a changé. Si ce n'était pas toi, va sur ${site} pour avoir de l'aide.`,
  },
  emailChanged: {
    subject: "Ton e-mail Ruken a changé",
    body: (site: string) => `Ton e-mail Ruken a changé. Si ce n'était pas toi, va sur ${site} pour avoir de l'aide.`,
  },
  /** `name` is the teen's first name as they typed it. */
  parent: {
    button: "Répondre",
    subject: (name: string) => `${name} te demande quelque chose pour Ruken`,
    body: (name: string, link: string) =>
      `Ton ado, ${name}, voudrait un fil Ruken qui apprend ses préférences. Dis oui ou non sur ${link}`,
  },
  code: {
    subject: "Ton code Ruken",
    body: (code: string) =>
      `Ton code Ruken est ${code}. Il nous montre que c'est bien toi, et il marche pendant 10 minutes. Ne le donne à personne. Si tu ne l'as pas demandé, tu n'as rien à faire.`,
  },
  /** STOP is what Twilio listens for, in every language. */
  texts: {
    playtest: (game: string, link: string) =>
      `Ruken: Tu participes au test de ${game}. ${link} Réponds STOP pour ne plus en recevoir.`,
    extra: (maker: string, extra: string, game: string, link: string) =>
      `Ruken: ${maker} a ajouté ${extra} à ${game}. ${link} Réponds STOP pour ne plus en recevoir.`,
    wishlist: (game: string, link: string) =>
      `Ruken: ${game}, dans ta liste de souhaits, est sorti. ${link} Réponds STOP pour ne plus en recevoir.`,
    answer: (link: string) =>
      `Ruken: Une personne de Ruken t'a répondu. ${link} Réponds STOP pour ne plus en recevoir.`,
  },
} satisfies MessageWords;
