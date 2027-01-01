import {
  ADULT_AGE,
  CODE_LIFETIME_MS,
  DELETION_WAIT_DAYS,
  KEY_UNUSED_DAYS,
  PENDING_MS,
  SESSION_SECONDS,
  STAFF_SESSION_SECONDS,
  WELCOME_BACK_MAX_AGE_SECONDS,
} from "../../account-rules.ts";
import type { LegalWordsShape } from "./shape.ts";

const sessionDays = SESSION_SECONDS / 86400;
const pendingMinutes = PENDING_MS / 60000;

const openIn = "L'inscription est ouverte aux États-Unis, au Canada, en Australie, en Nouvelle-Zélande et au Japon.";

export const words = {
  locale: "fr",
  terms: {
    title: "Conditions",
    intro: "Voici les règles pour utiliser Ruken. En créant un compte, tu les acceptes.",
    short: [
      "Un compte par personne. Connecte-toi avec ton e-mail et un mot de passe. Garde ton code pour toi : Ruken ne le demande jamais.",
      "Les jeux tournent dans ton navigateur. Tes sauvegardes restent avec ton compte. Un jeu peut être retiré ; dans ce cas, tes sauvegardes sont gardées.",
      "Gratuit jusqu'au lancement de Ruken.",
      "Les avis, les discussions, les clips et ta page sont à toi. Tu laisses Ruken les montrer sur Ruken. On retire ce qui ne respecte pas les règles.",
      "Les auteurs sont propriétaires de leurs jeux et acceptent le contrat des auteurs dans le Studio. Une personne joue à chaque jeu avant sa sortie.",
      "Dis-le-nous avec Signaler un problème. On peut mettre en pause un compte qui ne respecte pas les règles, et on te dit pourquoi. S'il s'agit d'un mal fait à un enfant, on peut dire seulement que c'était quelque chose qu'on n'autorise pas.",
    ],
    what: {
      title: "Ce qu'est Ruken",
      bullets: [
        "Ruken est un endroit où trouver des jeux et y jouer dans ton navigateur.",
        "Regarder est gratuit. Tout le monde peut voir le fil sans compte.",
        "Il te faut un compte pour jouer. C'est gratuit jusqu'au lancement de Ruken.",
        "Les auteurs mettent leurs jeux sur Ruken. Chaque auteur a une page avec ses jeux et ses liens.",
      ],
      after:
        "Ces règles couvrent ruken.io et l'outil en ligne de commande. Le code que d'autres personnes ont écrit pour eux a ses propres licences, sur la page Licences.",
    },
    who: {
      title: "Qui peut s'inscrire",
      bullets: [
        `Tu dois avoir ${ADULT_AGE} ans ou plus pour créer un compte, où que tu vives.`,
        openIn,
        "Une personne, un compte. Utilise un e-mail qui est à toi.",
        `Si tu as moins de ${ADULT_AGE} ans et déjà un compte, il est verrouillé jusqu'à tes ${ADULT_AGE} ans. Tu peux quand même te connecter pour télécharger tes informations ou supprimer ton compte.`,
      ],
    },
    account: {
      title: "Ton compte",
      bullets: [
        "Garde ton mot de passe pour toi. Ce qui se passe sur ton compte relève de ta responsabilité.",
        "Tu peux changer ton mot de passe ou supprimer ton compte à tout moment dans les Réglages.",
      ],
    },
    membership: {
      title: "Ce que ça coûte",
      bullets: ["Ruken est gratuit jusqu'à son lancement. Tu ne donnes ni carte ni moyen de paiement pour t'inscrire."],
    },
    games: {
      title: "Les jeux sur Ruken",
      bullets: [
        "Ce sont les auteurs qui font les jeux, pas Ruken. Une personne de Ruken vérifie chaque jeu avant qu'il arrive sur Ruken.",
        `Pour l'instant, il n'y a pas de jeux pour adultes (${ADULT_AGE}+) sur Ruken.`,
        "Un jeu tourne à part de Ruken. Il ne reçoit jamais ta connexion ni ton compte.",
        "Un auteur peut retirer son jeu de Ruken à tout moment, donc un jeu que tu aimes peut disparaître.",
      ],
    },
    rules: {
      title: "Ce qu'aucun jeu ne peut contenir",
      after:
        "Une personne de Ruken vérifie tout ça avant qu'un jeu arrive sur Ruken. Un jeu qui ne respecte pas ces règles est retiré.",
      bullets: [
        "Pas de pornographie.",
        "Pas de jeux d'argent.",
        "Pas de pub. Un jeu ne peut montrer aucune sorte de publicité.",
      ],
    },
    fair: {
      title: "Joue franc jeu",
      bullets: [
        "N'essaie pas de t'introduire dans Ruken, ni dans le compte de quelqu'un.",
        "N'utilise pas Ruken pour enfreindre la loi ou faire du mal à quelqu'un.",
        "Ne mets rien sur Ruken que tu n'as pas le droit de partager.",
        "N'utilise pas Ruken si les lois américaines sur les sanctions disent qu'on ne peut pas te servir.",
      ],
    },
    post: {
      title: "Ce que tu publies",
      text: "Ce que tu publies sur Ruken est à toi. Tu nous laisses le garder, le copier et le montrer pour faire marcher Ruken, gratuitement, jusqu'à sa suppression. Ne publie que ce que tu as fait ou que tu peux partager. On peut retirer tout ce qui ne respecte pas ces conditions.",
    },
    copied: {
      title: "Œuvres copiées",
      text: "Si quelque chose ici copie ton œuvre, envoie-nous un avis depuis la page Œuvres copiées. On le retire rapidement. On ferme les comptes des personnes qui continuent de mettre en ligne ce qui n'est pas à elles.",
    },
    pause: {
      title: "Si on met ton compte en pause ou qu'on le ferme",
      text: "On peut mettre en pause ou fermer un compte qui ne respecte pas ces règles. On te dit pourquoi, sauf si la loi ou la sécurité de quelqu'un nous en empêche. Tu peux nous demander de regarder à nouveau. Tu peux supprimer ton compte à tout moment.",
    },
    makers: {
      title: "Si tu fais des jeux",
      text: "Avant d'envoyer ton premier jeu, tu acceptes le contrat des auteurs. Il dit ce que tu laisses Ruken faire avec ton jeu et comment les auteurs sont payés. Si cette page et le contrat disent des choses différentes, c'est le contrat qui l'emporte.",
    },
    wrong: {
      title: "Si quelque chose se passe mal",
      bullets: [
        "On travaille dur pour que Ruken marche, mais on le propose « tel quel ». On ne peut pas promettre qu'il marchera toujours, ni que chaque jeu marchera sur ton appareil.",
        "Si on te doit de l'argent pour un problème, le maximum qu'on te doit est ce que tu nous as payé dans les 12 mois d'avant, ou 100 $ (dollars américains) si c'est plus. On ne doit rien pour ce que personne ne pouvait prévoir.",
        "Rien de tout ça ne limite ce qu'on doit pour les dommages qu'on a causés exprès ou par une très grande négligence, ni un droit que ta loi interdit de te retirer. En Australie et en Nouvelle-Zélande, tu gardes tes garanties de consommateur.",
      ],
    },
    disagree: {
      title: "Si on n'est pas d'accord",
      bullets: [
        "Écris-nous d'abord. De chaque côté, on se donne 30 jours pour régler ça avant d'aller au tribunal.",
        "La loi de l'Illinois, aux États-Unis, s'applique, et ce sont ses tribunaux qui décident. Tu peux passer par un tribunal des petits litiges là où tu vis. Si tu es consommateur ou consommatrice hors des États-Unis, tu gardes les droits que ta propre loi te donne, et tu peux aller au tribunal là-bas.",
      ],
    },
    changes: {
      title: "Changements",
      text: "Quand un changement compte pour toi, on t'envoie un e-mail au moins 30 jours avant qu'il commence, et on te demande de l'accepter la prochaine fois que tu ouvres Ruken. Si tu n'es pas d'accord, tu peux supprimer ton compte. À chaque changement, on change la date en haut.",
    },
    feedLink: "Comment marche le fil",
    makerLink: "Lire le contrat des auteurs",
    licensesLink: "Licences",
    copiedLink: "Œuvres copiées",
    contactLink: "Contact",
    privacyLink: "Lire ce qu'on garde sur toi",
  },
  privacy: {
    title: "Confidentialité",
    short: [
      "Tu peux regarder le fil sans compte.",
      "Pour créer un compte, il nous faut ton e-mail, un mot de passe et ta date de naissance.",
      `On ne garde pas ta date de naissance. On garde seulement le jour de tes ${ADULT_AGE} ans.`,
      "L'abonnement est gratuit jusqu'au lancement de Ruken. On ne prend ni carte ni moyen de paiement.",
      "On compte combien de temps les membres jouent à chaque jeu, pour pouvoir payer les personnes qui l'ont fait.",
      "Ruken n'a pas de pub, et aucun jeu sur Ruken ne peut en avoir. On ne vend pas ce qu'on sait de toi.",
      "Certaines parties de Ruken sont désactivées pour l'instant, comme les avis, les discussions et les questions aux auteurs. Cette page en parle encore, parce qu'on garde ce que tu y as laissé.",
      `Tu peux supprimer ton compte à tout moment. ${DELETION_WAIT_DAYS} jours plus tard, on retire tes informations, sauf ce qui est indiqué dans Supprimer ton compte.`,
    ],
    keep: {
      title: "Ce qu'on garde",
      bullets: [
        "L'e-mail avec lequel tu te connectes, et ton numéro de téléphone si tu l'as utilisé pour créer ton compte. On envoie les codes et les messages sur ton compte à ton e-mail.",
        "Ton mot de passe. On le garde brouillé, donc personne chez Ruken ne peut le lire.",
        "Ton nom. Le nom que tu donnes en t'inscrivant. Les personnes qui te suivent, tes amis et toute personne qui voit tes jeux le voient.",
        "Ton adresse. On en crée une à partir de ton nom, pour que tes amis puissent te trouver et t'envoyer des jeux.",
        "La langue que tu as choisie. On la garde avec ton compte, pour que Ruken et nos e-mails l'utilisent partout où tu te connectes. On la supprime avec ton compte.",
        `Ton âge. On demande ta date de naissance pour vérifier que tu as l'âge de t'inscrire. On garde seulement le jour de tes ${ADULT_AGE} ans, pour savoir si tu as moins de ${ADULT_AGE} ans. Si tu n'as pas l'âge de t'inscrire, on ne garde rien de ce que tu as tapé.`,
        "On garde quelles Conditions tu as acceptées, et quand. On supprime ça avec ton compte.",
        `Pendant que tu t'inscris. Tant que tu n'as pas tapé le code qu'on t'a envoyé par e-mail, on garde ton e-mail, ton mot de passe brouillé et le jour de tes ${ADULT_AGE} ans, pendant ${pendingMinutes} minutes au plus.`,
        `Tes connexions. Pour chaque téléphone ou ordinateur où tu te connectes, on garde son adresse internet et le nom de son navigateur. Une connexion dure ${sessionDays} jours après la dernière fois que tu as utilisé Ruken, ou jusqu'à ce que tu te déconnectes.`,
        `Tes ordinateurs. Si tu laisses un ordinateur utiliser ton Ruken (npx @ruken/cli sign-in), on garde son nom, une copie brouillée de sa clé, et quand il a été autorisé et utilisé pour la dernière fois. Une clé cesse de marcher après ${KEY_UNUSED_DAYS} jours sans être utilisée, ou quand tu la retires. Changer ou réinitialiser ton mot de passe retire tous les ordinateurs.`,
        `Pendant qu'un ordinateur demande à se connecter. On garde la ville et le pays d'où vient la demande, pour te les montrer avant que tu dises Oui. Le code marche pendant ${CODE_LIFETIME_MS / 60000} minutes, et les anciens codes sont effacés quand de nouveaux arrivent.`,
        "La liste d'attente. Tant que Ruken est accessible sur invitation seulement, si tu t'inscris sans invitation, on garde le fait que tu attends et depuis quand. L'équipe voit ton nom, ton adresse Ruken et la date de ton inscription. On supprime le fait que tu as attendu quand on te laisse entrer, ou avec ton compte. On garde une note de qui t'a laissé entrer et quand.",
        "Ta page de membre. On garde ton nom et ton adresse de membre, une ligne sur toi, la photo, la bannière et les liens que tu ajoutes, et l'ordre de tes sections. Si tu publies ta page, tout le monde peut voir ton nom et ton adresse. Les nombres sont de simples totaux.",
        "Photos et bannières. Une nouvelle photo ou bannière s'affiche tout de suite. Personne chez Ruken ne la regarde avant. Tout le monde peut signaler une page, et une personne de Ruken la regarde alors. On n'envoie tes photos à aucun vérificateur extérieur.",
        "Liens. On vérifie l'adresse d'un nouveau lien avec nos propres règles avant que quelqu'un d'autre le voie. On ne l'envoie à personne. S'il ne passe pas, une personne de Ruken le regarde.",
        "Ta boîte de réception. On la compose avec ce qui est déjà sur Ruken : les réponses que tu reçois, les j'aime, les personnes qui te suivent, et les jeux que tu suis ou qui sont dans ta liste de souhaits. On garde quand tu l'as regardée pour la dernière fois et ce que tu nous as demandé de te signaler.",
        "Questions à un auteur. Quand tu demandes de l'aide à un auteur, son équipe peut lire ta question et ce que tu écris ensuite. L'équipe de Ruken ne la lit que si toi ou l'auteur signalez un message. Elle voit alors ce message et ceux d'avant. On la supprime quand tu supprimes ton compte. Les personnes au Japon ne peuvent ni en envoyer ni en recevoir.",
        "Tu peux signaler la page de n'importe qui. On garde quelle page, ta raison, ce que tu as écrit et quand. Seule l'équipe de Ruken lit le signalement. Tu peux choisir de masquer la personne une fois le signalement envoyé.",
        "Signalements. Quand tu signales quelque chose, on garde une note de ce qu'on a décidé pendant 90 jours pour pouvoir te le dire. On ne dit jamais à personne qui a fait un signalement.",
        "Messages à Ruken. Si tu nous écris depuis la page Contact, on garde ce que tu as tapé, ton e-mail, ta langue, quand c'est arrivé, ce qu'on a fait et notre réponse. Certains formulaires demandent aussi ton nom, ton adresse ou ton numéro de téléphone, et on les garde aussi. L'équipe les lit. Un avis sur une œuvre copiée peut être montré à la personne qui l'a mise en ligne, et la réponse à un avis va à la personne qui l'a envoyé. On supprime le tout un an après notre réponse. S'il s'agit d'une image intime, d'une œuvre copiée, ou de la police et des tribunaux, on le supprime 3 ans après.",
        "Quand Ruken agit. Si on renvoie un jeu, retire quelque chose, donne un avertissement ou met un compte en pause, on garde ce qu'on a fait, quand et pourquoi. L'équipe peut aussi écrire des notes sur un compte. On garde tout ça après la suppression du compte. Le compte y est désigné par un code, et on cache les numéros de téléphone, les e-mails et les dates de naissance que l'équipe tape dans les notes sur un compte.",
        "Si on t'annonce une décision, le message reste dans ta boîte de réception pendant 90 jours. Si tu nous demandes de regarder à nouveau, on supprime ce que tu as écrit avec ton compte. Si tu l'as demandé au nom d'un studio, c'est supprimé avec le studio.",
        "Si on ferme un compte pour de bon, on garde une copie brouillée de son numéro de téléphone et de son e-mail, pour qu'ils ne puissent plus servir à s'inscrire. On la garde après la suppression du compte.",
        `Mal fait à un enfant. Si une photo ou une bannière peut faire du mal à un enfant, on la met sous clé et on peut la signaler à la CyberTipline, comme la loi le demande. On garde la photo et qui l'a mise en ligne, avec son nom, son adresse sur Ruken, son numéro de téléphone, l'e-mail avec lequel la personne se connecte, celui avec lequel elle paie s'il y en a un, le jour de ses ${ADULT_AGE} ans, son pays et sa région, quand elle s'est inscrite, et jusqu'à 50 connexions avec l'adresse internet, le type d'appareil et l'endroit approximatif. On garde tout ça après la suppression du compte. Si on s'est trompé et qu'on ne l'a pas signalée, on supprime ce qu'on a copié sur la personne après 7 jours, sauf si un autre dossier sur elle est ouvert ou a été signalé.`,
      ],
    },
    shares:
      "Qui partage l'argent de ton studio. On garde qui le partage, le pourcentage de chaque personne et qui a dit oui. Tout le monde peut voir ta part sur la page argent du studio. On la garde après la suppression de ton compte, sans ton nom.",
    fans: "Grâce à qui tu es là. Si tu t'inscris depuis le lien d'un auteur, on garde de quel auteur il s'agit, pour pouvoir le payer. Il voit combien de personnes se sont inscrites, jamais qui.",
    deeper: {
      play: [
        "D'où tu viens. Quand tu appuies sur Jouer avec ta session ouverte, on garde ce qui t'a fait venir au jeu (le fil, la page d'un auteur, la recherche ou un ami) et si tu es sur un téléphone, une tablette ou un ordinateur. On supprime ça quand tu supprimes ton compte.",
        "Ce que voient les auteurs. L'auteur d'un jeu voit des totaux : combien de personnes ont joué, si elles sont revenues, ce qui les a amenées, sur quoi elles ont joué, et le pays choisi à l'inscription. Jamais qui, et jamais un groupe de moins de 10 personnes.",
      ],
      clip: "Les clips que tu vois. On compte combien de fois chaque clip est montré, regardé pendant 3 secondes, et sert à lancer le jeu. On garde les nombres, pas qui.",
    },
    team: "Si tu rejoins l'équipe d'un studio, on garde que tu en fais partie, ce que tu peux y faire et quand tu l'as rejointe. L'équipe peut voir ton nom, ta photo et ce que tu peux faire, et les visiteurs de la page du studio aussi, sauf si tu choisis de ne pas y apparaître. Une invitation est gardée jusqu'à ce que tu y répondes ou qu'elle soit retirée. Quand tu pars, on supprime ta place dans l'équipe.",
    moved: "Si tu déplaces un jeu vers un studio, on garde que tu l'avais avant et quand tu l'as déplacé.",
    editors:
      "Si tu changes un jeu d'un studio, on garde ce que tu as changé et quand, et l'équipe peut voir que c'était toi. Si un Propriétaire renvoie un changement, on garde ce qu'il a écrit jusqu'à ce que tu l'envoies à nouveau. Quand tu quittes l'équipe, ton nom est retiré de ce que tu as changé.",
    history: [
      "Quand toi ou ton équipe changez un jeu, on garde ce qui a changé, quand, et qui l'a fait. Si c'était avec une clé créée pour un assistant ou un script, on garde aussi le nom de la clé. Si on a envoyé de nouveaux fichiers depuis GitHub pour l'équipe, on garde ça. Pour les textes, les réponses, les prix, les couleurs et l'origine des fichiers, on garde aussi ce qu'il y avait avant. On garde qui l'a envoyé pour vérification, quand les joueurs l'ont reçu, si on l'a vérifié, et s'il a été annulé, quand et par qui. Chaque changement reste jusqu'à un an. Dans un studio, les Propriétaires et les personnes qui peuvent modifier voient les changements et qui les a faits. Quand tu quittes une équipe, ton nom et ceux de tes clés sont retirés des changements de cette équipe.",
      "Si tu crées une clé pour un assistant IA ou un script, on garde son nom, une copie brouillée de la clé, pour quels jeux elle est, ce qu'elle peut faire, et quand elle a été créée et utilisée pour la dernière fois. On supprime ça quand tu retires la clé, changes ton mot de passe, quittes cette équipe ou supprimes ton compte. Le nom de la clé reste sur les changements qu'elle a faits jusqu'à un an, ou jusqu'à ce que tu quittes cette équipe. Si tu nous demandes d'envoyer les nouvelles versions depuis GitHub, on garde qui l'a activé et quand, la version la plus récente qu'on a vue, et quand on a regardé. On supprime ça quand c'est désactivé.",
    ],
    using: [
      "Si tu utilises Ruken en tant que studio, on garde ce que tu suis, aimes ou enregistres, ce que tu annules, et quand, pendant un an au maximum. Ses Propriétaires et les personnes qui peuvent modifier peuvent voir que c'était toi. Quand tu quittes l'équipe, ton nom en est retiré.",
      "On garde quel studio tu utilises sur chaque téléphone ou ordinateur, jusqu'à ce que tu reviennes à ton compte ou que tu te déconnectes.",
    ],
    notices: {
      keep: "Si tu fais des jeux, on t'envoie un e-mail quand il se passe quelque chose avec eux ou avec ton studio, comme une question, un avis, une vente, quelqu'un qui rejoint ton équipe ou des nouvelles de Ruken. Tu choisis ce qu'on t'envoie dans ton Studio. On garde ce que tu as choisi et quand, et quand on t'a envoyé des nouvelles pour la dernière fois. On supprime tout ça avec ton compte.",
      resend:
        "Resend envoie nos e-mails : les codes, les messages sur ton compte, les réponses quand tu nous écris, et les nouvelles des jeux que tu fais ou de ton studio.",
    },
    translations:
      "Quand quelqu'un lit Ruken dans une autre langue, on envoie les mots publics de cette page, comme la page d'un jeu, un avis ou une discussion, à Anthropic, dont l'IA les traduit. On ne dit pas à Anthropic qui les a écrits. On garde la traduction jusqu'à ce que les mots soient modifiés ou supprimés. Anthropic n'entraîne pas son IA avec. Anthropic les supprime sous 30 jours, sauf s'il faut les garder plus longtemps à cause de la loi ou parce qu'ils enfreignent ses règles.",
    playerEmails: {
      keep: "Si tu as 18 ans ou plus et un e-mail sur ton compte, on t'envoie un e-mail quand tu obtiens une place dans un test, qu'un jeu de ta liste de souhaits sort ou qu'un auteur que tu suis sort un nouveau jeu. Tu peux désactiver chacun d'eux dans les Réglages. On garde ce que tu as choisi et quand, et quand on t'a envoyé ces nouvelles pour la dernière fois. On supprime tout ça avec ton compte.",
      resend:
        "Resend envoie nos e-mails : les codes, les messages sur ton compte, les réponses quand tu nous écris, les nouvelles de tes tests, de ta liste de souhaits et des auteurs que tu suis, et les nouvelles des jeux que tu fais ou de ton studio.",
    },
    paid: [
      "Comment tu reçois ton argent. Coinflow garde tes informations bancaires et vérifie qui tu es. On garde les 4 derniers chiffres et le pays de ta banque, ou l'adresse de ton portefeuille, jusqu'à ce que tu supprimes ton compte.",
      "Si on peut te payer. On garde si la vérification de ton identité a réussi, si tu paies tes impôts aux États-Unis ou ailleurs, et si ton formulaire fiscal est prêt. On ne voit jamais ta pièce d'identité ni ton numéro fiscal. On supprime ça quand tu supprimes ton compte.",
    ],
    safe: {
      title: "Protéger ton compte",
      bullets: [
        "On compte les essais de chaque adresse internet pendant un court moment, pour ralentir les personnes qui devinent des mots de passe.",
        "Si quelqu'un tape trop de fois un mauvais mot de passe pour un e-mail ou un numéro, on suspend pendant une heure la connexion avec cet e-mail ou ce numéro. Pour ça, on garde cet e-mail ou ce numéro brouillé.",
      ],
    },
    age: {
      title: "Vérification de l'âge",
      text: `Les jeux pour adultes (${ADULT_AGE}+) ne sont pas sur Ruken pour l'instant, donc on ne vérifie l'âge de personne avec son visage. Si Didit a vérifié le tien avant, on garde la réponse et le jour de tes ${ADULT_AGE} ans, jamais la photo ni la pièce d'identité.`,
    },
    texts: {
      title: "SMS",
      bullets: [
        "Ruken n'envoie pas de SMS en ce moment. Twilio a envoyé ceux d'avant.",
        "On garde une note qu'un SMS est parti et quand. Cette note ne contient pas ton numéro.",
        openIn,
      ],
    },
    membership: {
      title: "Ton abonnement",
      bullets: [
        "S'inscrire est gratuit jusqu'au lancement de Ruken. On ne prend ni carte ni moyen de paiement, et rien n'est envoyé à une société de paiement.",
        "On garde ta formule, si ton abonnement est actif, et la date de ton inscription. Avant le début des formules payantes, on mettra cette page à jour et on te demandera d'ajouter un moyen de paiement avant de te faire payer quoi que ce soit.",
      ],
    },
    play: {
      title: "À quoi tu joues",
      beat: (seconds: number) =>
        `Pendant que tu joues, ton navigateur nous dit toutes les ${seconds} secondes si tu joues encore : l'onglet est affiché, le jeu est à l'écran, et le jeu reçoit tes touches et tes appuis.`,
      bullets: [
        "Chaque fois que tu appuies sur Jouer, on garde quel jeu, quand, et ton compte si ta session est ouverte.",
        "C'est comme ça qu'on mesure le temps de jeu. Le temps de jeu des membres décide comment leur argent est partagé entre les auteurs, et quels jeux passent en premier dans le fil.",
        "Les jeux tournent à leur propre adresse, à part de Ruken, et ne voient jamais ta connexion. Un jeu peut communiquer avec d'autres sites que son auteur a indiqués, et ces sites voient ton adresse internet, comme n'importe quel site.",
      ],
    },
    feed: {
      title: "Ton fil",
      bullets: [
        "Si ta session est ouverte, tu peux dire à ton fil ce que tu veux voir plus et moins : depuis un jeu dans le fil, depuis Ton fil dans ton compte, ou en répondant à « Bien choisi ? ». On garde ce que tu as choisi, et quand.",
        "Tu vois tout ça dans Ton fil, et tu peux en retirer ce que tu veux. Recommencer oublie tout. Si tu désactives Apprendre de ce que je regarde, on ne garde rien de nouveau, et si tu le réactives, ça repart de zéro.",
        "Ça disparaît quand tu supprimes ton compte.",
      ],
    },
    clip: {
      title: "Ce que tu fais sur un clip",
      bullets: [
        "Les jeux que tu aimes, enregistres ou repostes. Quand tu appuies sur J'aime, Enregistrer ou Reposter sur un jeu, on garde quel jeu, sur quoi tu as appuyé, et quand. Tout le monde voit combien de personnes aiment un jeu. Tes amis (les personnes que tu suis et qui te suivent aussi) voient aussi ton nom sur les jeux que tu aimes, et ta photo si tu es adulte ; personne d'autre ne voit qui. Ça disparaît quand tu appuies à nouveau, ou quand tu supprimes ton compte.",
        "Plus ou moins de jeux comme ça. On garde quel jeu, ce que tu as choisi et quand, pour changer ton fil.",
        "Les jeux que tu signales. Si tu signales un jeu, on garde quel jeu, ce qui n'allait pas selon toi, ce que tu as écrit, et quand. Seule l'équipe de Ruken le lit. L'auteur du jeu ne voit jamais qui l'a signalé. Ça disparaît quand tu retires ton signalement, ou quand tu supprimes ton compte.",
        "Quand tu appuies, ton appareil envoie un petit code pour qu'un appui envoyé deux fois compte une seule fois. On garde ce code pendant un jour.",
      ],
    },
    friends: {
      title: "Suivre, amis et envois",
      bullets: [
        `Les auteurs et les jeux que tu suis. On garde qui et ce que tu suis, et quand. Sur la page publique d'un adulte, tout le monde peut ouvrir les listes des personnes qui le suivent et qu'il suit. Si tu as moins de ${ADULT_AGE} ans, seuls tes amis peuvent ouvrir les tiennes. Toi seul peux voir quels jeux tu suis. On retire ça quand tu ne suis plus, ou quand toi ou l'auteur supprimez votre compte.`,
        "Tes amis sont les personnes que tu suis et qui te suivent aussi.",
        "Ce que voient tes amis. Seuls tes amis peuvent voir à quoi tu joues en ce moment, à quoi tu as joué cette semaine et ce que tu viens d'obtenir. Les trois sont activés au départ. Tu peux désactiver chacun dans les Réglages.",
        "Les personnes que tu bloques, masques ou restreins. On garde tes choix dans la liste Personnes des Réglages. On ne le dit jamais à l'autre personne. Masquer te cache ce qu'elle publie. Restreindre lui cache ton activité. Elle seule peut voir ses réponses à tes avis et discussions, à part l'équipe et l'auteur du jeu dans le Studio.",
        "Bloquer cache ta page à son compte, fait que vous ne vous suivez plus et efface les jeux et les discussions que vous avez partagés. Débloquer ne ramène rien de tout ça. Un blocage ne vaut que pour un compte connecté. Les visiteurs non connectés peuvent toujours voir les pages publiques des adultes.",
        "Les jeux que tes amis t'envoient. Quand un ami t'envoie un jeu, on garde qui a envoyé quel jeu à qui, quand, et quand tu l'as vu pour la première fois. Quand tu retires un jeu de À toi, on ne le dit jamais à la personne qui l'a envoyé. Tout disparaît quand l'un de vous deux supprime son compte.",
      ],
    },
    wish: {
      title: "Les jeux que tu veux",
      text: "Sur un jeu qui n'est pas encore sorti, tu peux appuyer sur Liste de souhaits. On garde quels jeux tu as choisis et quand, et on te prévient à leur sortie. Personne d'autre ne voit ta liste. Les auteurs voient combien de personnes ont ajouté leur jeu, jamais qui. Un jeu disparaît quand tu le retires de ta liste, et toute la liste disparaît quand tu supprimes ton compte.",
    },
    reviews: {
      title: "Avis et discussions",
      bullets: [
        "On montre tes étoiles et tes mots, tes réponses, tes discussions et tes commentaires avec ton nom.",
        "On garde les signalements que tu fais sur un avis, une réponse, une discussion ou un commentaire, et ceux faits sur les tiens. L'équipe voit ce qui a été signalé, pourquoi et quand.",
      ],
    },
    testing: {
      title: "Tester des jeux",
      text: "Quand un jeu n'est pas encore sorti, tu peux demander à le tester, et son auteur peut t'inviter ou t'envoyer un lien. On garde le fait que tu as demandé ou rejoint le test, comment, ce que l'auteur a répondu, et quand. L'auteur voit ton nom, l'adresse de ta page, ta photo et quand tu as demandé ou rejoint. Si tu annules ta demande ou quittes le test, on l'efface. Si l'auteur a dit non ou a arrêté ton test, on le garde jusqu'à ce que tu supprimes ton compte. On garde aussi les liens d'invitation des auteurs, même les anciens, pour qu'un ancien lien ouvre encore la page du jeu.",
    },
    makers: {
      title: "Si tu fais des jeux",
      bullets: [
        "Ta page : son adresse, ton nom, une ligne sur toi, ta photo, tes liens et tes couleurs. Les mêmes limites d'âge s'appliquent que sur une page de membre.",
        "On compte les visites sur ta page et les appuis sur tes liens. On garde les nombres, pas qui.",
        "Tes jeux : les fichiers qu'on copie depuis ton GitHub, tes clips, et tes réponses sur chaque jeu. Les notes de l'équipe sur chaque jeu sont gardées aussi.",
        "Ton GitHub : lesquels de tes comptes et dépôts GitHub tu laisses Ruken lire. On y lit les fichiers de jeu que tu choisis.",
        "Le contrat des auteurs : quelle version tu as acceptée, et quand. Et pour chaque jeu, quand tu as dit qu'il est à toi ou que tu as la permission.",
        "Si tu signales la page d'un auteur, on garde quelle page, ta raison, ce que tu as écrit, et quand. Seule l'équipe de Ruken lit le signalement.",
      ],
    },
    cookies: {
      title: "Les cookies et ton navigateur",
      text: "Ruken n'a aucun cookie pour la pub, et aucun qui te suive sur d'autres sites. Tu peux changer tes choix quand tu veux sur la page des cookies.",
    },
    share: {
      title: "Avec qui on partage",
      text: "Ces entreprises traitent certaines de tes informations pour nous. PostHog ne le fait que si tu le choisis.",
      after:
        "On ne vend pas ce qu'on sait de toi, et on ne le partage pas pour de la pub. Donc si ton navigateur envoie un signal « ne pas vendre », il n'y a rien à désactiver.",
      bullets: [
        "Cloudflare fait marcher le site et garde les fichiers des jeux, les clips et les photos. Son réseau voit ton adresse internet pour t'apporter chaque page. Il compte aussi les visites, seulement si tu le choisis.",
        "Neon garde notre base de données.",
        `Didit vérifiait les âges quand Ruken avait des jeux ${ADULT_AGE}+.`,
        "Twilio envoyait nos SMS et vérifiait les numéros de téléphone quand Ruken envoyait des SMS.",
        "Resend envoie nos e-mails : les codes, les messages sur ton compte, et les réponses quand tu nous écris.",
        "GitHub permet à Ruken de lire les dépôts que les auteurs choisissent. Ses ordinateurs font aussi la copie de notre base de données chaque nuit.",
        "Sentry nous aide à trouver les erreurs.",
        "PostHog compte ce que les gens regardent et touchent, et le garde dans l'UE.",
        "Zoho héberge notre boîte mail : ce que tu nous envoies par e-mail et nos réponses, jusqu'à ce qu'on les supprime.",
      ],
    },
    where: {
      title: "Où sont tes informations",
      text: "On garde tes informations aux États-Unis. Certaines des entreprises qui nous aident travaillent aussi dans d'autres pays. Les lois là-bas peuvent être différentes des tiennes.",
    },
    police: {
      title: "Police et tribunaux",
      text: "On donne les informations de quelqu'un à la police ou à un tribunal seulement quand la loi nous y oblige, ou quand quelqu'un risque d'être gravement blessé. On prévient d'abord la personne, sauf si la loi ou la sécurité de quelqu'un nous en empêche.",
    },
    errors: {
      title: "Erreurs et comptage",
      text: "Cloudflare et PostHog ne comptent que si Pour savoir ce qui plaît est activé. Cloudflare compte les visites. Ton navigateur lui dit quelle page tu as ouverte, de quelle page tu viens, ton type de navigateur et d'appareil, et la vitesse de chargement de la page. Il déduit ton pays de ton adresse internet, et ne garde pas l'adresse. Il n'utilise pas de cookies, et ça ne nous permet pas de savoir qui tu es. PostHog compte ce que les gens regardent et touchent, et le garde dans l'UE. Quand quelque chose casse sur nos propres ordinateurs, Sentry reçoit toujours un rapport, sans dire qui tu es. Ton navigateur ne signale ce qui casse que si Pour repérer ce qui casse est activé. Tu peux utiliser tout Ruken avec les deux désactivés.",
    },
    logs: {
      title: "Journaux",
      text: "Le réseau de Cloudflare voit ton adresse internet pour t'apporter la page. Ce qu'on garde sur un compte, c'est ce que cette page indique plus haut.",
    },
    long: {
      title: "Combien de temps on garde tout ça",
      text: "Tant que tu as un compte, on garde ce que cette page indique. Après sa suppression, ce qui est indiqué dans Supprimer ton compte reste.",
    },
    choices: {
      title: "Tes choix",
      bullets: [
        "Supprimer ton compte : ouvre les Réglages, puis « Supprimer mon compte ».",
        "Changer ton mot de passe : ouvre les Réglages, puis « Mot de passe ».",
        "Retirer un ordinateur : ouvre les Réglages, puis « Tes connexions », puis « Retirer » sous Tes ordinateurs.",
      ],
    },
    ask: {
      title: "Ce que tu peux demander",
      text: "Où que tu vives, tu peux demander à voir ce qu'on garde sur toi, à en recevoir une copie, à le faire corriger ou à le faire supprimer. Demande-le depuis la page Contact. On vérifie que c'est toi et on répond dans les 4 semaines. Si notre réponse ne te convient pas, demande-nous de regarder à nouveau, ou adresse-toi à l'autorité de protection des données là où tu vis.",
    },
    under: {
      title: `Moins de ${ADULT_AGE} ans`,
      bullets: [
        `Ruken est pour les personnes de ${ADULT_AGE} ans et plus. Si tu es plus jeune, tu ne peux pas créer de compte.`,
        `Si tu as moins de ${ADULT_AGE} ans et déjà un compte, il est verrouillé jusqu'à tes ${ADULT_AGE} ans. On garde ce qu'il contient. Tu peux quand même te connecter pour télécharger tes informations ou supprimer ton compte.`,
        "Si tu as déjà demandé à un parent pour ton fil, on garde une copie brouillée de son numéro ou de son e-mail, sa réponse et quand il l'a donnée, jusqu'à ce que tu supprimes ton compte.",
        `Si tu as moins de ${ADULT_AGE} ans, ou si on ne connaît pas ton âge, tu ne vois pas les jeux pour adultes.`,
        `Si tu as moins de ${ADULT_AGE} ans, ta page est réservée à tes amis. Les autres voient seulement ton nom, ton adresse, les nombres et Suivre. Personne d'autre, pas même un ami, ne voit ta photo, ta bannière ni tes liens. Seuls les membres connectés peuvent te trouver avec Rechercher, et seulement avec ton adresse complète.`,
      ],
    },
    delete: {
      title: "Supprimer ton compte",
      bullets: [
        `Quand tu supprimes ton compte, ton abonnement s'arrête tout de suite. Tes sessions sont fermées partout, et chaque ordinateur que tu as autorisé est retiré. Tu as ${DELETION_WAIT_DAYS} jours pour changer d'avis : il suffit de te reconnecter.`,
        `Après ${DELETION_WAIT_DAYS} jours, on retire ton numéro de téléphone, ton e-mail, ton nom et ton âge, ta page, ta photo et tes liens, ta connexion GitHub et ta liste de jeux. Les jeux qui sont en ligne sur Ruken restent en ligne, avec leurs fichiers, leurs clips et leurs images, et Ruken s'en occupe. Tes autres jeux disparaissent, avec leurs fichiers, leurs clips et leurs images. Si on a fermé ton compte pour de bon, une copie brouillée de ton numéro de téléphone et de ton e-mail reste. Si on a mis sous clé quelque chose à toi parce que ça pouvait faire du mal à un enfant, ce qu'on a copié pour ça reste aussi, sauf si on s'est trompé.`,
        "En même temps, on retire ta bannière, tes choix de sections et les réglages de Ce que voient tes amis. On efface les blocages, les masquages et les restrictions dans les deux sens.",
        "Certaines traces restent, sans numéro de téléphone ni e-mail : les paiements, le temps de jeu, quel contrat un auteur a accepté, quand il a dit qu'un jeu est à lui, et le fait que des SMS sont partis. On en a besoin pour que nos comptes d'argent restent justes. Ce que l'équipe a décidé sur ton compte et pourquoi, et les notes qu'elle a écrites dessus, restent aussi. Le compte y est désigné par un code.",
        "Si tu as fait des jeux, le nom et la ligne de chaque jeu, le dépôt GitHub d'où il vient, et les notes de l'équipe sur lui restent aussi. Le nom d'un dépôt contient souvent ton nom GitHub.",
        "Twilio garde ses propres traces selon ses propres règles.",
        "Copies de secours. Chaque nuit, on fait une copie verrouillée de notre base de données et une deuxième copie des fichiers de Ruken, pour qu'une panne ne les fasse pas perdre. Les ordinateurs de GitHub font la première, et Cloudflare garde les deux. Ce que tu supprimes peut rester dans ces copies jusqu'à 14 jours de plus. On les utilise seulement pour les vérifier et pour remettre Ruken en marche après une panne.",
      ],
    },
    changes: {
      title: "Changements",
      text: "Quand Ruken change ce qu'il garde, cette page change aussi, tout comme la date en haut.",
    },
    termsLink: "Lire les conditions",
    cookiesLink: "Cookies",
    contactLink: "Contact",
    feedLink: "Comment marche le fil",
  },
  storage: {
    consent: { purpose: "Retient le jour et tes deux choix.", duration: "Un an." },
    language: { purpose: "Retient la langue que tu as choisie.", duration: "Un an." },
    video: {
      purpose: "Qualité vidéo. On garde ton choix sur cet appareil pour que les clips se lisent comme tu l'as choisi.",
      duration: "Jusqu'à ce que tu l'effaces.",
    },
    motion: {
      purpose:
        "Animations. On garde ton choix sur cet appareil pour que les écrans bougent, ou restent fixes, comme tu l'as choisi.",
      duration: "Jusqu'à ce que tu l'effaces.",
    },
    session: {
      purpose: "Garde ta session ouverte.",
      duration: `Jusqu'à ${sessionDays} jours après la dernière fois que tu as utilisé Ruken, ou jusqu'à ta déconnexion.`,
    },
    staff: {
      purpose:
        "Connexion de l'équipe. Si tu travailles chez Ruken, on garde une deuxième connexion sur cet appareil pendant que tu utilises les pages de l'équipe.",
      duration: `Jusqu'à ${STAFF_SESSION_SECONDS / 3600} heures, ou jusqu'à ta déconnexion.`,
    },
    signup: {
      purpose: "Garde ton inscription en cours pendant que tu tapes le code qu'on t'a envoyé par e-mail.",
      duration: `${pendingMinutes} minutes.`,
    },
    posthog: {
      purpose:
        "Permet à PostHog de compter ton navigateur une seule fois. Il n'est là que quand Pour savoir ce qui plaît est activé.",
      duration: "Un an, ou jusqu'à ce que tu le désactives.",
    },
    welcome: {
      purpose: "Dit « Bon retour » une fois, quand tu annules la suppression de ton compte.",
      duration: `${WELCOME_BACK_MAX_AGE_SECONDS / 60} minutes.`,
    },
  },
  cookiePage: {
    title: "Cookies",
    short: [
      "Certains cookies gardent ta session ouverte. Ceux-là restent toujours activés.",
      "D'autres nous aident à voir ce qui casse et ce qui plaît. C'est toi qui choisis.",
      "Pas de pub, donc pas de cookies de pub.",
    ],
    choices: { title: "Tes choix" },
    working: {
      title: "Pour faire marcher Ruken",
      line: "La connexion, ta langue et tes choix de cookies.",
      always: "Toujours activé",
    },
    breaks: {
      title: "Pour repérer ce qui casse",
      line: "Nous prévient quand un écran ne marche pas, pour qu'on puisse le réparer.",
    },
    likes: {
      title: "Pour savoir ce qui plaît",
      line: "Compte les visites, et ce que les gens regardent et touchent. Jamais qui tu es.",
    },
    use: {
      title: "Les cookies qu'on utilise",
      text: "Ruken utilise ces cookies pour que tout marche. Tu choisis si Sentry repère ce qui casse dans ton navigateur, et si Cloudflare compte les visites et PostHog ce que les gens regardent et touchent.",
    },
    long: {
      title: "Combien de temps ils durent",
      text: "Désactiver un réglage arrête cet outil tout de suite et retire ce qu'il gardait dans ton navigateur.",
    },
    saved: "C'est enregistré",
  },
} satisfies LegalWordsShape;
