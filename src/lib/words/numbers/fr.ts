import type { Counted } from "../counts.ts";
import type { NumbersWords } from "./shape.ts";


/** Numbers in Studio: its cards, and the same rows as a spreadsheet. */
export const words = {
  locale: "fr",
  emptyLine: (game: string) => `Dès que des gens joueront à ${game}, tu verras combien y ont joué et s'ils sont revenus.`,
  onLast: { "7d": (change: string) => `${change} par rapport à la semaine dernière`, "28d": (change: string) => `${change} par rapport aux 28 jours d'avant`, "12m": (change: string) => `${change} par rapport à l'année d'avant` },
  ofPlayers: (percent: string) => `${percent} des joueurs`,
  best: ((day, people, n) => `Ton meilleur jour : ${day}, avec ${people} ${n < 2 ? "personne" : "personnes"}.`) as (day: string, people: string, n: number) => string,
  everyDay: "Voir chaque jour",
  people: ((shown, n) => `${shown} ${n < 2 ? "personne" : "personnes"}`) as Counted,
  since: (day: string) => `On a commencé à compter le ${day}.`,
  none: "Rien à montrer pour le moment.",
  feed: {
    title: "Du fil au jeu", lede: "Combien de fois chaque étape a eu lieu.",
    shown: "Ont vu un clip", watched: "Ont regardé 3 secondes", played: "Ont appuyé sur Jouer", stayed: "Ont joué 5 minutes",
    ofWatched: (percent: string) => `${percent} de ceux qui ont regardé`, ofPlayed: (percent: string) => `${percent} de ceux qui ont appuyé`,
  },
  clips: {
    title: "Tes clips", lede: "Quel clip donne envie d'appuyer sur Jouer.", best: "Le meilleur",
    upright: (n: number) => `Clip vertical ${n}`, wide: (n: number) => `Clip large ${n}`,
    shown: ((times) => `Affiché ${times} fois`) as Counted, shownFew: "Affiché moins de 10 fois",
    tapped: (percent: string) => `${percent} ont appuyé sur Jouer`, tappedFew: "Moins de 10 ont appuyé sur Jouer",
  },
  alike: (game: string, percent: string) => `Jeux comme ${game} : environ ${percent} reviennent le lendemain.`,
  sources: { title: "D'où ils viennent", feed: "Le fil", maker_page: "Ta page", friend: "Envoyé par un ami", search: "La recherche", other: "Ailleurs" },
  devices: { title: "Sur quoi ils ont joué", phone: "Téléphone", computer: "Ordinateur", tablet: "Tablette" },
  places: { title: "Où ils habitent", other: "Autres endroits" },
  money: {
    title: "Argent", pool: "Temps de jeu des membres", poolLine: "Ta part de la cagnotte des membres",
    rule: "Les extras sont comptés après les frais, le jour de la vente. Le temps de jeu est ajouté quand le relevé du mois est définitif. Ce que tu paies aux créateurs n'est pas déduit ici.",
  },
  reviews: {
    title: "Avis", score: "Note actuelle", fresh: "Nouveaux avis", all: "Tous les avis", few: "La note s'affiche à partir de 3 avis.",
    moved: { up: (was: string) => `en hausse, avant : ${was}`, down: (was: string) => `en baisse, avant : ${was}`, same: "comme avant" },
  },
  share: (game: string) => `Partager ${game}`,
  exact: "Les ventes et les avis sont comptés un par un.",
  privacy: "On ne montre jamais qui est un joueur. Les nombres de joueurs sont arrondis à la dizaine, et un groupe de moins de 10 personnes n'a pas de chiffre. Les mêmes chiffres sont dans le CLI de Ruken.",
  sheet: {
    get: "Télécharger le tableau", short: "Tableau", making: "Préparation", ready: "Ton tableau est prêt.", failed: "Le tableau n'a pas pu être créé.", before: "Note d'avant",
    name: (game: string, period: string) => `ruken-${game}-chiffres-${period}.csv`,
    columns: { part: "Partie", what: "Quoi", number: "Nombre", unit: "Unité" },
    since: "Début du comptage", alike: "Le lendemain, dans des jeux du même genre", all: "En tout", people: "personnes", percent: "pour cent", minutes: "minutes", times: "fois", dollars: "dollars américains",
    percentPlayed: "pour cent qui ont appuyé sur Jouer", middle: "valeur médiane", sold: "ventes", stars: "étoiles", reviews: "avis",
  },
} satisfies NumbersWords;
