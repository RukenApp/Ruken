import { countsIn, type Counted } from "../counts.ts";
import type { PeopleWordsShape } from "./shape.ts";

const counts = countsIn("fr");
const retry = "Réessayer";
const connection = "Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.";
const restrictLine = "Ses réponses à tes messages ne s'affichent que pour cette personne.";

export const words = {
  locale: "fr",
  menu: {
    more: "Plus", signIn: "Connecte-toi d'abord", report: "Signaler cette page",
    mute: "Masquer", unmute: "Ne plus masquer", restrict: "Restreindre", unrestrict: "Ne plus restreindre", block: "Bloquer", unblock: "Débloquer",
    memberMute: "Masque ses reposts et ses avis. Cette personne n'est pas prévenue.",
    makerMute: "Masque ses clips dans ton fil. Les jeux que tu as marchent toujours.",
    unrestrictLine: "Ses réponses à tes messages s'affichent à nouveau pour tout le monde.",
    restrictLine, memberBlock: "Cette personne ne peut ni voir ta page ni te trouver.",
    makerBlock: "Masque ses jeux, et tu ne suis plus ce compte. Les jeux que tu as marchent toujours.",
    muteToo: (name: string) => "Masquer aussi " + name,
    mutedToo: (name: string) => "Tu masques aussi " + name + ".",
    failed: "Ça n'a pas marché. " + connection, retry,
  },
  ask: {
    block: (name: string) => "Bloquer " + name + " ?",
    blocking: "Blocage", blockLine: "Cette personne ne peut ni voir ta page, ni te trouver, ni te répondre.",
    blockHint: "Elle n'est pas prévenue. Débloque-la quand tu veux dans Réglages, Personnes.",
    maker: "Ses jeux disparaissent de la recherche et de ton fil, et tu ne suis plus ce compte. Les jeux et les extras que tu as marchent toujours depuis ta bibliothèque.",
    restrict: (name: string) => "Restreindre " + name + " ?",
    restricting: "Restriction",
    restrictLine: "Ses réponses à tes avis et à tes discussions ne s'affichent que pour cette personne. Tu peux toujours voir sa page. Elle n'est pas prévenue.",
    cancel: "Annuler", retry,
  },
  toast: {
    undo: "Annuler", muted: (name: string) => "Tu masques " + name + ".",
    unmuted: "Ses reposts et ses avis s'affichent à nouveau.", makerUnmuted: "Ses clips s'affichent à nouveau.",
    restricted: (name: string) => "Tu restreins " + name + ". " + restrictLine,
    unrestricted: (name: string) => "Tu ne restreins plus " + name + ".",
    blocked: (name: string) => "Tu bloques " + name + ".", unblocked: (name: string) => "Tu ne bloques plus " + name,
  },
  list: {
    title: "Personnes", unmuted: (name: string) => "Tu ne masques plus " + name, blocked: "Bloquées", muted: "Masquées", restricted: "Restreintes",
    count: (n: number) => n === 0 ? "Personne" : counts(n, { one: "# personne", other: "# personnes" }),
    empty: "Personne ici", hint: "Les personnes que tu bloques, masques ou restreins s'affichent ici.",
    failed: "Cette liste ne s'est pas chargée", connection, retry, more: "Afficher plus", loading: "Chargement",
  },
  friendsSee: {
    title: "Ce que voient tes amis", line: "Tes amis sont les personnes que tu suis et qui te suivent aussi. Voici ce qu'ils voient sur ta page.",
    playing: "À quoi je joue en ce moment", played: "À quoi j'ai joué", earned: "Ce que j'ai obtenu",
    hint: "Les succès dans les jeux", failed: "Ça ne s'est pas enregistré. " + connection,
  },
  activity: {
    title: "Ce que voient tes amis", playing: "Joue en ce moment", played: "A joué cette semaine", earned: "Vient d'obtenir",
    award: (title: string, game: string) => title + ", dans " + game,
  },
  follows: {
    // Under the number on a page. `counted` is the number and its word on one line.
    followers: (n: number) => n < 2 ? "Follower" : "Followers", following: ((n) => n < 2 ? "Suivi" : "Suivis") as (n: number) => string,
    counted: { followers: (shown: string, n: number) => shown + (n < 2 ? " follower" : " followers"), following: ((shown, n) => shown + (n < 2 ? " suivi" : " suivis")) as Counted },
    search: "Rechercher", follow: "Suivre", unfollow: "Ne plus suivre",
    noFollowers: "Pas encore de followers", followersHint: "Les followers s'affichent ici.",
    noFollowing: "Ne suit encore personne", followingHint: "Les personnes suivies s'affichent ici.",
    noMatch: "Aucun résultat", spelling: "Vérifie l'orthographe, ou essaie un mot plus court.", everyone: "Afficher tout le monde",
    failed: "Cette liste ne s'est pas chargée", moreFailed: "La suite ne s'est pas chargée", connection, retry, more: "Afficher plus", loading: "Chargement",
  },
  video: {
    title: "Qualité vidéo", auto: "Automatique", autoLine: "La meilleure que ta connexion permet",
    save: "Économie de données", saveLine: "Des clips moins nets, qui utilisent moins de données",
    best: "La meilleure", bestLine: "Les clips les plus nets, qui utilisent le plus de données",
    hint: "Pour les clips dans le fil et sur les pages de jeu. Les jeux choisissent la leur.", device: "Sur cet appareil",
  },
  page: {
    friends: "Seuls les amis peuvent en voir plus.", private: "Tu es la seule personne à voir ta page", publish: "Mettre ma page en ligne",
    reposts: "Reposts", reviews: "Avis", reviewCount: () => "Avis", noReposts: "Pas encore de reposts", repostsHint: "Les reposts s'affichent ici.",
    noReviews: "Pas encore d'avis", reviewsHint: "Les avis s'affichent ici.", showAgain: "Afficher à nouveau",
    failed: "Ça ne s'est pas chargé. " + connection, retry, back: "Retour au fil", more: "Afficher plus",
  },
  search: { signIn: "Connecte-toi pour trouver des gens.", games: (n: number) => counts(n, { one: "# jeu", other: "# jeux" }) },
} satisfies PeopleWordsShape;
