import type { EmailWords } from "./shape.ts";

/** What signing in with an email adds to the words for a phone. Only the sheets that ask for one load it. */
export const words = {
  wrong: "Cet e-mail n'a pas l'air bon. Vérifie-le et réessaie.",
  way: "Téléphone ou e-mail",
  ways: { phone: "Téléphone", email: "E-mail" },
  live: "Où tu habites",
  changeCountry: "Changer de pays",
  noTexts: (country: string) => `On ne peut pas encore envoyer de SMS dans ce pays : ${country}.`,
  emailOnly: "E-mail seulement",
  texts: "Souvent, les SMS n'arrivent pas en Chine.",
  useEmail: "Utiliser un e-mail",
  byPhone: "J'ai rejoint Ruken avec un numéro de téléphone",
  phoneWrong:
    "Ce mot de passe ne correspond pas. Réessaie. Tu l’as oublié ? On ne peut pas envoyer de codes par SMS pour l’instant, alors utilise l’e-mail que tu as ajouté.",
  /** The getting-in cards for someone who picked Email. What isn't here reads the same. */
  gettingIn: {
    title: { code: "Saisis le code reçu par e-mail", parentsent: "On a écrit à ton parent" },
    phoneHint: "Ton e-mail",
    text: "M'envoyer le code",
    texting: "Envoi de l'e-mail",
    hint: (age: number) => `On t'enverra un code par e-mail. Il faut avoir ${age} ans ou plus.`,
    sent: (email: string) =>
      `On a envoyé 6 chiffres à ${email}. Tu ne les vois pas ? Regarde dans tes spams ou courriers indésirables.`,
    sentIf: (email: string) =>
      `Si un compte Ruken utilise ${email}, on y a envoyé 6 chiffres. Tu ne les vois pas ? Regarde dans tes spams ou courriers indésirables, ou essaie un autre e-mail.`,
    resentIf: "Si un compte l'utilise, on a envoyé un nouveau code. Utilise l'e-mail le plus récent.",
    taken: "Cet e-mail a déjà un compte.",
    nophone: "Aucun compte n'utilise encore cet e-mail. Vérifie-le, ou crée un compte.",
    locked:
      "Trop d'essais ratés. Pour protéger ton compte, on t'enverra un code par e-mail et tu choisiras un nouveau mot de passe.",
    guessed: "Vérifie où tu habites. Corrige si c'est faux.",
    parentPhone: "L'e-mail de ton parent",
    own: "C'est ton propre e-mail. Saisis celui de ton parent.",
    parentFailed: "On n'a pas pu écrire à cette adresse. Vérifie-la et réessaie.",
    parent: "Écrire à mon parent",
    parentTexting: "Envoi de l'e-mail à ton parent",
    wait: (email: string) => `On enverra un seul e-mail à ${email} quand Ruken ouvrira dans ton pays.`,
  },
  /** The same, for a code that was emailed. */
  code: {
    label: "Le code reçu par e-mail",
    wrong: "Ce code ne correspond pas. Regarde l'e-mail et réessaie.",
    resent: "On a envoyé un nouveau code. Utilise l'e-mail le plus récent.",
    changeNumber: "Changer d'e-mail",
  },
  settings: {
    why: "Pour que personne d'autre ne puisse ajouter un e-mail.",
    whyNow: "Désormais, on se connecte à Ruken avec son e-mail. Saisis ton mot de passe, puis ajoute ton e-mail.",
    whyChange: "Pour que personne d'autre ne puisse changer ton e-mail.",
    none: "Ajoute ton e-mail, puis connecte-toi avec.",
    now: (email: string) => `Pour l'instant, ton e-mail est ${email}. Saisis le nouveau.`,
    field: "Ton e-mail",
    check: "On t'envoie un code par e-mail pour vérifier que c'est bien le tien.",
    used: "Quelqu'un utilise déjà cet e-mail sur Ruken. Saisis-en un autre.",
    added: "E-mail ajouté",
    changed: "E-mail modifié",
    changedLine: (email: string) =>
      `À partir de maintenant, connecte-toi avec ${email}. On a aussi écrit à ton ancienne adresse pour signaler le changement.`,
    forgot: (email: string) => `On va envoyer un code à ${email}. Ensuite, tu choisiras un nouveau mot de passe.`,
    sent: (email: string) =>
      `On a envoyé 6 chiffres à ${email}. Tu ne les vois pas ? Regarde dans tes spams ou courriers indésirables.`,
    noPhone: "Ajoute ton numéro de téléphone, puis connecte-toi avec ton téléphone ou ton e-mail.",
    whyNoPhone: "Pour que personne d'autre ne puisse ajouter un numéro de téléphone.",
    addedPhone: "Numéro de téléphone ajouté",
    addedLine: {
      phone: (email: string) => `Tu peux maintenant te connecter avec ${email}.`,
      email: (phone: string) => `Tu peux maintenant te connecter avec ton e-mail ou le ${phone}.`,
    },
  },
} satisfies EmailWords;
