import { countsIn } from "../counts.ts";
import type { NumbersWords } from "./shape.ts";

const counts = countsIn("ru");
/** Long dates end in "г." already. */
const dot = (line: string) => line.endsWith(".") ? line : `${line}.`;
const peopleOf = (shown: string, n: number) => `${shown} ${counts(n, { few: "человека", other: "человек" })}`;

export const words = {
  locale: "ru",
  emptyLine: (game) => `Когда в «${game}» начнут играть, вы увидите, сколько было игроков и вернулись ли они.`,
  onLast: { "7d": (change) => `${change} к прошлой неделе`, "28d": (change) => `${change} к предыдущим 28 дням`, "12m": (change) => `${change} к предыдущему году` },
  ofPlayers: (percent) => `${percent} игроков`,
  best: (day, people, n) => `Ваш лучший день: ${day}, ${peopleOf(people, n)}.`,
  everyDay: "Посмотреть по дням",
  people: peopleOf,
  since: (day) => dot(`Мы начали это считать ${day}`),
  none: "Пока нечего показать.",
  feed: {
    title: "От ленты до игры", lede: "Как часто происходил каждый шаг.",
    shown: "Увидели клип", watched: "Посмотрели 3 секунды", played: "Нажали «Играть»", stayed: "Играли 5 минут",
    ofWatched: (percent) => `${percent} посмотревших`, ofPlayed: (percent) => `${percent} нажавших`,
  },
  clips: {
    title: "Ваши клипы", lede: "После какого клипа люди нажимают «Играть».", best: "Лучший",
    upright: (n) => `Вертикальный клип ${n}`, wide: (n) => `Широкий клип ${n}`,
    shown: (times, n) => `Показан ${times} ${counts(n, { few: "раза", other: "раз" })}`, shownFew: "Показан меньше 10 раз",
    tapped: (percent) => `${percent} нажали «Играть»`, tappedFew: "Меньше 10 нажали «Играть»",
  },
  alike: (game, percent) => `В игры, похожие на «${game}», на другой день возвращаются около ${percent}.`,
  sources: { title: "Откуда пришли", feed: "Лента", maker_page: "Ваша страница", friend: "От друга", search: "Поиск", other: "Откуда-то ещё" },
  devices: { title: "На чём играли", phone: "Телефон", computer: "Компьютер", tablet: "Планшет" },
  places: { title: "Где живут", other: "Другие места" },
  money: {
    title: "Деньги", pool: "Время игры участников", poolLine: "Ваша доля в фонде участников",
    rule: "Дополнения считаются после комиссий, в день продажи. Время игры добавляется, когда отчёт за месяц становится окончательным. То, что вы платите блогерам, здесь не вычитается.",
  },
  reviews: {
    title: "Отзывы", score: "Оценка сейчас", fresh: "Новые отзывы", all: "Все отзывы", few: "Оценка появляется после 3 отзывов.",
    moved: { up: (was) => `выросла, было ${was}`, down: (was) => `упала, было ${was}`, same: "как раньше" },
  },
  share: (game) => `Поделиться: «${game}»`,
  exact: "Продажи и отзывы считаются поштучно.",
  privacy: "Мы никогда не показываем, кто именно играет. Число игроков округлено до 10, а у группы меньше 10 человек числа нет. Те же цифры есть в Ruken CLI.",
  sheet: {
    get: "Скачать таблицу", short: "Таблица", making: "Готовим", ready: "Ваша таблица готова.", failed: "Таблица не получилась.", before: "Оценка раньше",
    name: (game, period) => `ruken-${game}-numbers-${period}.csv`,
    columns: { part: "Раздел", what: "Что", number: "Число", unit: "В чём считаем" },
    since: "Начало подсчёта", alike: "На другой день, в похожих играх", all: "Всё", people: "люди", percent: "проценты", minutes: "минуты", times: "разы", dollars: "доллары США",
    percentPlayed: "процент нажавших «Играть»", middle: "посередине", sold: "продано", stars: "звёзды", reviews: "отзывы",
  },
} satisfies NumbersWords;
