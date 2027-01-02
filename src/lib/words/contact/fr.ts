import type { ContactWordsShape } from "./shape.ts";

export const words = {
  locale: "fr",
  title: "Contacter Ruken",
  description:
    "Écris à Ruken, avec ou sans compte : une image intime, une copie, tes données, la sécurité ou autre chose.",
  headline: "Contacter Ruken",
  intro: "Choisis le sujet. Tu n'as pas besoin d'un compte, et une personne de Ruken lit chaque message.",
  email: "Ou envoie-nous un e-mail :",
  danger: "Si quelqu'un est en danger en ce moment, appelle d'abord le numéro d'urgence de ton pays.",
  member: {
    title: "Tu as un compte ?",
    line: "La réponse arrive dans ta boîte de réception.",
    button: "Demander à Ruken",
  },
  kinds: {
    "private-picture": {
      row: "Une image intime de moi",
      line: "Une photo ou une vidéo nue ou sexuelle, mise en ligne sans accord. Vraie ou faite avec l'IA.",
      title: "Faire retirer une image intime",
      lines: [
        "Dis-nous s'il y a sur Ruken une photo ou une vidéo nue ou sexuelle, sans l'accord de la personne. Elle peut être vraie ou faite avec l'IA.",
        "Si la demande est réelle, nous la retirons en 48 heures, avec les copies que nous pouvons trouver.",
        "Ne nous envoie pas l'image. Dis-nous où elle est.",
      ],
      young:
        "La personne qu'on y voit a moins de 18 ans ? Dis-le dans ton message. Take It Down, un service gratuit, aide à faire retirer ces images d'autres sites aussi.",
      youngLink: "Aller sur Take It Down",
    },
    copying: {
      row: "Quelqu'un a copié mon œuvre",
      line: "Un jeu, un dessin, une musique ou un texte à toi, sur Ruken sans ton accord.",
      title: "Signaler une œuvre copiée",
      lines: [
        "Ceci est pour la personne à qui l'œuvre appartient, ou quelqu'un qu'elle laisse agir pour elle. C'est un avis légal, donc nous demandons ce que la loi demande.",
        "Nous pouvons le montrer à la personne qui l'a mise en ligne.",
      ],
      read: "Ce que nous faisons des œuvres copiées",
    },
    "put-back": {
      row: "Mon contenu a été retiré par erreur",
      line: "Nous avons retiré quelque chose à toi comme copie, et ce n'en était pas une.",
      title: "Demander de le remettre",
      lines: [
        "Ceci est pour quelque chose que nous avons retiré parce que quelqu'un a dit que c'était une copie. C'est une réponse légale à son avis, donc nous la lui envoyons, avec ton nom et ton adresse.",
        "Si cette personne ne va pas au tribunal, nous le remettons 10 à 14 jours ouvrables après avoir reçu ceci.",
      ],
      read: "Ce que nous faisons des œuvres copiées",
    },
    privacy: {
      row: "Mes données",
      line: "Voir, corriger ou supprimer ce que Ruken garde sur toi.",
      title: "Poser une question sur tes données",
      lines: [
        "Demande ce que nous gardons sur toi, une copie, une correction ou une suppression. Dis-nous laquelle.",
        "Si tu as un compte, écris son e-mail ci-dessous. Nous y envoyons un code et tu nous le renvoies. C'est comme ça que nous savons que c'est toi.",
        "Nous n'envoyons, ne changeons et ne supprimons rien avant de savoir que le compte est à toi.",
      ],
      read: "Lire ce que nous gardons",
    },
    police: {
      row: "Police, tribunaux et avocats",
      line: "Une demande légale ou un courrier légal.",
      title: "Demandes légales",
      lines: [
        "Dis-nous qui tu es, où tu travailles, ce que tu demandes et selon quelle loi. Nous te dirons où envoyer les papiers.",
        "Si une vie est en danger, dis-le en premier.",
      ],
      read: "Lire ce que nous gardons",
    },
    access: {
      row: "J'ai du mal à utiliser Ruken",
      line: "Avec un lecteur d'écran, un clavier, tes yeux, tes oreilles ou tes mains.",
      title: "Dis-nous ce qui est difficile à utiliser",
      lines: [
        "Dis-nous ce que tu voulais faire, ce qui t'en a empêché, et ce que tu utilises, par exemple un lecteur d'écran.",
      ],
      read: "Utiliser Ruken avec un handicap",
    },
    security: {
      row: "Un problème de sécurité",
      line: "Un moyen d'atteindre le compte ou les données de quelqu'un.",
      title: "Signaler un problème de sécurité",
      lines: [
        "Dis-nous ce que tu as trouvé et comment le voir.",
        "Utilise ton propre compte. Ne regarde pas, ne change pas et ne garde pas les données des autres. Ne ralentis pas Ruken, ne lui envoie pas une avalanche de requêtes, et n'essaie pas de tromper les gens. Laisse-nous le temps de corriger avant d'en parler à quelqu'un d'autre. Ça couvre ruken.io, les applis, l'outil en ligne de commande, le kit pour les jeux et le code public de Ruken, mais pas les jeux faits par d'autres personnes.",
        "Si tu cherches des problèmes de sécurité de bonne foi et que tu suis les règles de cette page, on n'engagera pas d'action en justice contre toi et on ne demandera pas à la police de le faire. Tu as notre permission de chercher de cette façon, et ça n'enfreint pas nos Conditions. Si tu enfreins une règle sans le vouloir, arrête-toi et dis-le-nous, et la promesse tient toujours. On ne peut pas le promettre à la place de quelqu'un d'autre, comme l'auteur d'un jeu ou une entreprise à laquelle on fait appel.",
      ],
    },
    other: {
      row: "Autre chose",
      line: "Presse, travail ensemble, ou tout ce qui n'est pas ici.",
      title: "Écrire à Ruken",
      lines: ["Explique-nous avec tes mots."],
    },
  },
  back: "Toutes les façons de nous écrire",
  fields: {
    work: "Qu'est-ce qui est à toi ?",
    where: "Où est-ce sur Ruken ?",
    words: "Ton message",
    name: "Ton nom complet",
    email: "Ton e-mail",
    address: "Ton adresse",
    phone: "Ton numéro de téléphone",
  },
  hints: {
    work: "Dis ce que c'est, avec un lien s'il y en a un.",
    where: "L'adresse de la page, comme ruken.io/g/… ou ruken.io/@…, et ce qu'il faut y chercher.",
    words: "Tout ce qui peut nous aider.",
    signs: "Écrire ton nom vaut signature.",
    email: "Nous te répondons ici.",
  },
  more: "Y a-t-il autre chose à savoir ?",
  page: "Quelle page était-ce ?",
  wrong: "Quelle était l'erreur ?",
  swear: "Coche chaque chose qui est vraie",
  swears: {
    about_me: "Je suis la personne qu'on y voit, ou elle me laisse demander pour elle.",
    no_yes: "Je crois de bonne foi que c'est en ligne sans l'accord de cette personne.",
    not_allowed:
      "Je crois de bonne foi que ni la personne à qui l'œuvre appartient, ni son représentant, ni la loi ne permettent cette utilisation.",
    truth:
      "Cet avis est exact et, sous peine de parjure, l'œuvre est à moi ou je peux agir pour la personne à qui elle appartient.",
    mistake:
      "Sous peine de parjure, je crois de bonne foi que cela a été retiré par erreur, ou parce qu'on l'a confondu avec autre chose.",
    court:
      "J'accepte le tribunal fédéral de l'endroit où j'habite, ou tout tribunal où l'on peut trouver Ruken si j'habite hors des États-Unis, et je recevrai les papiers légaux de la personne qui a envoyé l'avis, ou de quelqu'un qui agit pour elle.",
  },
  keeps: "Nous utilisons ce que tu envoies seulement pour nous en occuper.",
  keepsLink: "Lire ce que nous gardons",
  send: "Envoyer",
  missing: {
    empty: "C'est vide.",
    email: "Ça ne ressemble pas à un e-mail.",
    tick: "Coche si c'est vrai. Nous en avons besoin.",
  },
  failed: "L'envoi n'a pas marché. Réessaie.",
  limited: "Beaucoup de choses ont été envoyées d'ici aujourd'hui. Réessaie plus tard.",
  done: {
    title: "C'est bien reçu",
    number: (number: string) => `Ton numéro est ${number}.`,
    picture:
      "Une personne de Ruken regarde et, si la demande est réelle, l'image est retirée en 48 heures. Nous t'écrirons par e-mail.",
    line: "Une personne de Ruken lit ton message et répond par e-mail.",
    go: "Regarder le fil",
  },
  mail: {
    subject: "Ruken a reçu ton message",
    came: (number: string) => `Nous avons reçu ton message. Son numéro est ${number}.`,
    picture:
      "Une personne regarde et, si c'est une vraie image intime, elle est retirée en 48 heures. Nous t'écrirons quand ce sera fini.",
    soon: "Une personne de Ruken le lit et te répond ici. Si tu ne nous as pas écrit, tu n'as rien à faire.",
    answer: "Ruken a répondu à ton message",
    asks: "Ruken a une question sur ton message",
    back: (number: string) => `Pour répondre, écris-nous sur ruken.io/contact et donne ton numéro, ${number}.`,
    about: (number: string) => `C'est à propos de ton message ${number}.`,
  },
  copyright: {
    title: "Œuvres copiées",
    description: "Comment dire à Ruken que ton œuvre a été copiée, et ce qui se passe ensuite.",
    headline: "Œuvres copiées",
    intro:
      "Ce qui est sur Ruken doit appartenir à la personne qui l'y a mis. Si quelque chose à toi est ici sans ton accord, nous le retirons.",
    parts: [
      {
        title: "Si c'est à toi",
        text: "Envoie-nous un avis. Il dit ce qui est à toi, où c'est sur Ruken et comment te joindre, et tu le signes. Quand il contient tout ça, nous retirons la chose rapidement et nous prévenons la personne qui l'a mise en ligne.",
      },
      {
        title: "Si nous avons retiré le tien par erreur",
        text: "Envoie-nous une réponse. Nous la transmettons à la personne qui a envoyé l'avis. Si elle ne va pas au tribunal, nous le remettons 10 à 14 jours ouvrables après avoir reçu ta réponse.",
      },
      {
        title: "Si quelqu'un copie encore et encore",
        text: "Nous fermons les comptes des personnes qui continuent à mettre en ligne ce qui n'est pas à elles. D'abord un avertissement, puis une pause de 7 jours, puis de 30 jours, et ensuite le compte est fermé pour de bon. Si c'est très grave, nous le fermons tout de suite.",
      },
      {
        title: "Dis la vérité",
        text: "Aux États-Unis, une personne qui envoie exprès un faux avis ou une fausse réponse peut devoir payer pour le tort causé.",
      },
    ],
    tell: "Signaler une œuvre copiée",
    back: "Demander de le remettre",
  },
  access: {
    title: "Utiliser Ruken avec un handicap",
    description:
      "Ce qui marche sur Ruken avec un lecteur d'écran, un clavier ou une manette, et ce qui ne marche pas encore.",
    headline: "Utiliser Ruken avec un handicap",
    intro:
      "Ruken doit marcher pour tout le monde. Nous le faisons selon les règles communes du web pour ça, WCAG 2.2 AA, et une machine vérifie chaque écran avec elles.",
    works: {
      title: "Ce qui marche",
      lines: [
        "Chaque bouton marche avec un clavier ou une manette, et tu vois sur lequel tu es.",
        "Les pages disent à un lecteur d'écran ce qu'elles sont.",
        "Tu peux agrandir les mots dans ton navigateur.",
        "Tu peux couper les animations dans les Réglages. Elles se coupent toutes seules si ton appareil demande moins de mouvement.",
      ],
    },
    not: {
      title: "Ce qui ne marche pas encore",
      lines: [
        "Les clips n'ont pas de sous-titres.",
        "Les auteurs font les jeux, donc certains ne peuvent pas être joués avec un lecteur d'écran ou d'une seule main.",
        "Les personnes qui utilisent un lecteur d'écran tous les jours n'ont pas essayé tout Ruken.",
      ],
    },
    tell: "Dis-nous ce qui est difficile à utiliser",
  },
} satisfies ContactWordsShape;
