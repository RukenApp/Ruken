import { countsIn } from "../counts.ts";
import type { LanguagesWords } from "./shape.ts";

// A language is always named as it calls itself, so these lines never put "en" or "le" straight before one.
const counts = countsIn("fr");
const lines = (n: number) => counts(n, { one: "# ligne", other: "# lignes" });

export const words = {
  locale: "fr",
  title: "Langues",
  lede: "Les joueurs voient ta page dans leur langue si tu l'as ajoutée.",
  add: "Ajouter une langue",
  english: { name: "Anglais", line: "Ton texte · la page et la boutique", pill: "Version d'origine" },
  foot: {
    ai: "Les traductions de l'IA ne s'affichent qu'une fois que tu les as relues. Chaque changement est vérifié comme les autres.",
    own: "Les joueurs voient une langue une fois qu'on l'a vérifiée. Chaque changement est vérifié comme les autres.",
  },
  tile: (on: number, all: number) =>
    all === 1
      ? "Ta page en plusieurs langues"
      : `Page en ${counts(on, { one: "# langue", other: "# langues" })} sur ${all}`,
  failed: "Tes langues ne se sont pas chargées",
  connection: "Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.",
  gameOff: "Ton jeu est retiré de Ruken, donc personne ne peut vérifier ça. Remets-le d'abord en ligne.",
  state: { draft: "Pas terminé", waiting: "En attente de vérification", sent_back: "À corriger", live: "Sur la page" },
  row: {
    done: "Tout est fait · relu par toi",
    translating: "Notre IA traduit ta page…",
    look: "Relire",
    write: "Écrire",
    ai: (n: number) => `Traduit par l'IA · ${lines(n)} à relire`,
    blank: (n: number) => `${lines(n)} à écrire`,
    aiFailed: (n: number) => `Notre IA n'a pas fini · ${lines(n)} à écrire`,
    fresh: (n: number) =>
      counts(n, {
        one: "# nouvelle ligne n'est pas encore dans cette langue",
        other: "# nouvelles lignes ne sont pas encore dans cette langue",
      }),
    seen: "Tu as tout relu",
    send: "Tu as tout relu · fais vérifier",
    back: "Lis pourquoi, puis renvoie",
  },
  card: {
    find: "Chercher une langue",
    none: "Aucune langue de ce nom. Essaies-en une autre.",
    line: {
      ai: "Notre IA traduit ta page. Tu la relis avant que les joueurs la voient.",
      own: "Tu écris chaque ligne. On vérifie avant que les joueurs la voient.",
    },
    yes: (name: string) => `Ajouter ${name}`,
    pick: "Ajouter une langue",
    busy: "Ajout",
  },
  look: {
    title: { ai: (name: string) => `Relis ta page : ${name}`, own: (name: string) => `Écris ta page : ${name}` },
    ai: (done: number, all: number) =>
      `C'est notre IA qui a écrit ces lignes. Corrige tout ce qui sonne faux. ${done} sur ${all} relues.`,
    own: (done: number, all: number) =>
      `Écris chaque ligne comme le diraient les joueurs de ton jeu. ${done} sur ${all} écrites.`,
    live: (all: number) => `Sur ta page. ${all === 1 ? "Tu as relu la seule ligne." : `Tu as relu les ${all} lignes.`}`,
    liveNew: (n: number) =>
      `Sur ta page. ${counts(n, { one: "# nouvelle ligne n'y est pas encore, donc les joueurs la lisent en anglais.", other: "# nouvelles lignes n'y sont pas encore, donc les joueurs les lisent en anglais." })}`,
    waiting: "En attente de vérification. On te préviendra dans ta boîte du Studio quand ce sera vérifié.",
    right: "C'est bon",
    change: "Modifier",
    write: "Écrire",
    wrote: "Écrit par toi",
    nothing: "Encore rien",
    save: "Enregistrer",
    cancel: "Annuler",
    saving: "Enregistrement",
    says: (name: string, line: string) => `${name} : ${line}`,
    left: (n: number) => `Encore ${lines(n)} à relire`,
    leftOwn: (n: number) => `Encore ${lines(n)} à écrire`,
    send: "Faire vérifier",
    sending: "Envoi",
    sent: (name: string) => `C'est envoyé. Les joueurs verront « ${name} » une fois qu'on l'aura vérifié.`,
    asked: "Il manque l'accord d'un Propriétaire. Tu peux encore modifier.",
    again: "Demander le reste à notre IA",
    aiFailed: "Notre IA n'a pas fini. Écris les lignes qui manquent, ou redemande-lui.",
    why: "Pourquoi on l'a renvoyé",
  },
  off: {
    ask: (name: string) => `Retirer « ${name} » de ta page ?`,
    button: (name: string) => `Retirer « ${name} » de ta page`,
    line: (name: string) =>
      `Les joueurs dont la langue est « ${name} » verront ta page en anglais. Ce que tu as écrit reste ici, donc tu peux la remettre quand tu veux.`,
    yes: "Retirer",
    keep: "Garder",
    busy: "Retrait",
    done: (name: string) => `« ${name} » n'est plus sur ta page`,
  },
  remove: {
    button: "Supprimer cette langue",
    change: "Supprimer ton changement",
    line: "Tu ne pourras pas récupérer ce que tu as écrit.",
    keep: "Garder",
  },
  wrong: {
    missing: "Ton jeu n'est pas encore dans cette langue.",
    pick: "Choisis une langue dans la liste.",
    twice: (name: string) => `Ton jeu a déjà « ${name} ».`,
    nothing: "Ton jeu n'a encore rien à traduire. Dis d'abord de quoi il parle.",
    words: "Écris avec des lettres simples.",
    empty: "Écris d'abord cette ligne.",
    long: (most: number) => `Limite-toi à ${most} caractères.`,
    changed: "Ça a changé pendant que tu étais ici. Recharge la page.",
    nothingToSend: "Il n'y a aucun changement à envoyer. Modifie d'abord quelque chose.",
    left: (n: number) => `Encore ${lines(n)} à relire.`,
    notSent: "Fais d'abord vérifier ton jeu.",
    often: "Notre IA a beaucoup traduit pour ce jeu aujourd'hui. Écris les lignes toi-même, ou réessaie demain.",
    noAi: "Notre IA ne traduit pas encore. Écris les lignes toi-même.",
    notOn: "Cette langue n'est pas sur ta page.",
    onlyTakeOff: "Il n'y a aucun changement à supprimer. Retire plutôt la langue de ta page.",
    failed: "Ça n'a pas marché. Réessaie.",
    gameOff: "Ton jeu est retiré de Ruken. Remets-le d'abord en ligne.",
  },
  // The check by a person at Ruken.
  check: {
    english: "Anglais",
    now: "Ce que lisent les joueurs maintenant",
    ask: (name: string) =>
      `Lis chaque ligne à côté de l'anglais. La version « ${name} » dit-elle la même chose, sans rien de grossier ?`,
    count: (n: number) => counts(n, { one: "# ligne à vérifier", other: "# lignes à vérifier" }),
  },
} satisfies LanguagesWords;
