import { agoIn } from "../relative-time.ts";
import type { HelperWords } from "./shape.ts";

export const words = {
  locale: "fr",
  ago: agoIn("fr", "à l'instant"),
  page: {
    title: "Assistants IA et clés",
    line: "Tout ce que tu peux faire ici, ton assistant IA peut le faire aussi : ajouter un jeu, répondre aux questions, l'envoyer, lire tes chiffres.",
    back: "Ton studio",
    set: {
      signIn: "npx @ruken/cli sign-in",
      mcp: "npx @ruken/cli mcp",
      copy: "Copier",
      title: "Configurer ton assistant IA",
      one: "1. Tape ceci une fois sur l'ordinateur où se trouve ton assistant IA. Tu appuies sur Oui sur Ruken, et tu choisis ce qu'il peut faire :",
      two: "2. Colle ceci là où ton assistant IA ajoute des outils :",
      three:
        "3. Dis ce que tu veux, par exemple « Envoie la dernière version de Moss Runner et publie les nouveautés ».",
    },
    keys: "Clés",
    keysLine: (maker: string) =>
      `Une clé permet à un assistant ou à un script d'agir pour ${maker}, sans rien faire de plus que ce que tu peux y faire. Tu es la seule personne à pouvoir voir ou retirer tes clés, et l'Historique dit laquelle a fait un changement.`,
    own: "tes propres jeux",
    none: "Pas encore de clés.",
    make: "Créer une clé",
    remove: "Retirer",
    removeOf: (name: string) => `Retirer la clé ${name}`,
    copy: "Copier la clé",
    made: "Clé créée. Copie-la maintenant : on ne la montre qu'une fois.",
    fresh: "nouvelle",
    used: (ago: string) => `utilisée ${ago}`,
    unused: (ago: string) => `créée ${ago}, pas encore utilisée`,
    stopped: "pas utilisée depuis 90 jours, donc elle ne marche plus",
    script: "Grande équipe ? Les mêmes commandes marchent dans tes propres scripts. Mets une clé dans RUKEN_KEY.",
    computers: "Les ordinateurs que tu as autorisés à tout faire sont dans les Réglages.",
    see: "Tes ordinateurs",
  },
  /** What a key can do. The three are the roles of a team. */
  role: { owner: "Propriétaire", edit: "Peut modifier", numbers: "Peut voir les chiffres" },
  roleLine: {
    owner: "Tout, y compris les prix, l'envoi des jeux et l'équipe.",
    edit: "Pages de jeu, clips, nouveautés, succès et discussions. Dans un studio, il faut l'accord d'un Propriétaire avant tout envoi en vérification.",
    numbers: "Chiffres et avis seulement. Ne peut rien modifier.",
  },
  editOwn:
    "Pages de jeu, clips, nouveautés, succès et discussions. C'est toi qui envoies ses changements en vérification.",
  ownerOwn: "Tout, y compris les prix et l'envoi des jeux.",
  make: {
    title: "Créer une clé",
    name: "À quoi sert-elle ?",
    example: "Par exemple : ordinateur de build",
    can: "Ce qu'elle peut faire",
    go: "Créer la clé",
    busy: "Création",
  },
  remove: {
    ask: (name: string) => `Retirer ${name} ?`,
    line: "Ce qui utilise cette clé s'arrête tout de suite. Tu peux créer une nouvelle clé quand tu veux.",
    yes: "Retirer",
    keep: "Garder",
    busy: "Retrait",
    done: "Clé retirée",
  },
  github: {
    title: "Envoyer les nouvelles versions depuis GitHub",
    on: "Quand tu mets de nouveaux fichiers sur GitHub pour un jeu en ligne, on les envoie en vérification dans l'heure environ. Rien n'est envoyé tant que quelque chose d'autre dans ce jeu t'attend.",
    agree:
      "Rien n'est envoyé pour le moment, car notre contrat des auteurs a changé. Envoie un jeu toi-même une fois et accepte le contrat.",
    off: "Désactivé. Les nouveaux fichiers sur GitHub attendent que tu les envoies depuis Versions.",
    by: (name: string) => `Activé par ${name}.`,
    only: "Un Propriétaire peut changer ça.",
  },
  /** The page that lets a computer in, where someone picks what it may do. */
  let: {
    can: "Ce qu'il peut faire",
    all: "Tout ce que tu peux faire",
    allLine:
      "Comme toi : dans tes propres jeux, dans tous les studios dont tu fais partie et comme joueur. Il peut lire ta boîte de réception et ta bibliothèque de jeux, et publier en ton nom.",
    for: (maker: string) =>
      `Les autres choix ne concernent que ${maker}. Tu peux le retirer quand tu veux dans Assistants IA et clés.`,
    done: "Tu peux fermer cette page et revenir à ton terminal.",
    see: "Voir tes clés",
  },
  wrong: {
    name: "Dis à quoi sert la clé.",
    long: "Utilise 60 caractères au plus.",
    many: "Trop d'essais. Attends un moment et réessaie.",
    full: "Tu as 20 clés. Retires-en une d'abord.",
    gone: "Tu ne peux plus créer cette clé ici.",
    signedOut: "Ta session est fermée. Reconnecte-toi, puis réessaie.",
    failed: "Ça ne s'est pas enregistré. Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.",
  },
  cli: {
    no: "Cette clé ne peut pas faire ça. Elle vaut pour un seul auteur, avec un seul rôle. Va voir ruken.io/make/studio/keys.",
    none: "Pas encore de clés.",
    role: "Choisis ce qu'elle peut faire : --role edit ou --role numbers. Seul le site crée une clé qui peut tout faire.",
    noKey: "Tu n'as aucune clé avec ce nom. Pour les voir : ruken keys",
    two: "Tu as plusieurs clés avec ce nom. Retire-la sur ruken.io/make/studio/keys.",
  },
} as const satisfies HelperWords;
