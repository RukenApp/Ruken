import type { InviteWords } from "./shape.ts";

export const words: InviteWords = {
  beta: "Bêta privée",
  only: "Pour l'instant, Ruken est accessible sur invitation seulement.", sent: "Tu as une invitation ? Ouvre le lien qu'on t'a envoyé.",
  join: "Rejoindre la liste d'attente", make: "Pas encore de compte ? Rejoins la liste d'attente",
  signUp: {
    invited: "Tu as une invitation pour Ruken", line: "Inscris-toi, et on te dira quand ta place est prête.",
    old: "Cette invitation ne marche plus. Inscris-toi pour rejoindre la liste d'attente, et on te dira quand ta place est prête.",
    nophone: { phone: "Aucun compte n'utilise encore ce numéro. Vérifie-le, ou rejoins la liste d'attente.", email: "Aucun compte n'utilise encore cet e-mail. Vérifie-le, ou rejoins la liste d'attente." },
  },
  waiting: {
    title: "Tu es sur la liste d'attente", thanks: (name: string) => `Merci, ${name}.`, few: "On ouvre l'accès à quelques personnes à la fois.",
    phone: "Reviens te connecter quand tu veux pour voir si ta place est prête.", email: "On t'enverra un e-mail quand ta place sera prête.",
    still: "Tu peux quand même regarder tous les clips.", now: "Tu as une invitation ? Ouvre le lien qu'on t'a envoyé, et tu entres tout de suite.",
  },
  home: {
    title: "Sur invitation pour l'instant", line: "On essaie d'abord Ruken avec un petit groupe.",
    terms: "Connecte-toi pour jouer. Pour l'instant, Ruken est accessible sur invitation seulement, et gratuit jusqu'au lancement.",
    cost: { when: "Maintenant, pendant la bêta privée", line: "Tous les jeux, dès que ta place est prête." },
  },
};
