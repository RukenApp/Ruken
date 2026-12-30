import { countsIn } from "../counts.ts";
import type { YouWords } from "./shape.ts";

const counts = countsIn("ru");
const hour = { one: "# час", few: "# часа", other: "# часов" },
  minute = { one: "# минута", few: "# минуты", other: "# минут" };
// A month comes in as "декабрь" or "декабрь 2025 г.". Beside a day it is "декабря", and after "в" it is "декабре".
const besideDay = (month: string) => month.replace(/т$/, "та").replace(/[ьй]$/, "я");
const after = (month: string) => month.replace(/^[а-я]+/, name => name.replace(/[ьй]$/, "") + "е");

export const words = {
  title: "Профиль",
  private: "Это видите только вы.",
  keep: "Играть дальше",
  wishlistNews: "Мы напишем вам во «Входящие» в день, когда выйдет каждая из них.",
  library: "Библиотека игр",
  tabName: "Библиотека",
  owned: "Что у вас есть",
  mine: "Мои игры",
  find: "Найти игры",
  games: n => (!n ? "Пока нет" : counts(n, { one: "# игра", few: "# игры", other: "# игр" })),
  tabs: { played: "Сыграно", wishlist: "Список желаний", playtests: "Тесты" },
  lists: { saved: "Сохранено", liked: "Нравится", reposts: "Репосты", sent: "Отправлено" },
  empty: {
    played: ["Вы ещё ни во что не играли", "Здесь появятся игры, в которые вы играете."],
    wishlist: ["В вашем списке желаний пока пусто", "Нажмите «В список желаний» у игры, которая ещё не вышла."],
    playtests: ["Тестов пока нет", "Когда автор пригласит вас на тест игры, она появится здесь."],
    owned: ["Вы ещё ничего не купили", "Здесь появятся дополнения, которые вы купите в играх."],
    saved: ["Вы ещё ничего не сохранили", "Здесь появятся игры, которые вы сохраните."],
    liked: ["Пока ничего не отмечено", "Здесь появятся игры, которые вам нравятся."],
    reposts: ["Репостов пока нет", "Здесь появятся репосты."],
    sent: ["Вы ещё ничего не отправили", "Здесь появятся игры, которые вы отправите друзьям."],
  },
  friends: n => `Отправлено ${counts(n, { one: "# другу", other: "# друзьям" })}`,
  gone: "Больше не на Ruken · Ваши сохранения остаются",
  today: "Сегодня",
  yesterday: "Вчера",
  daysAgo: days => counts(days, { one: "# день назад", few: "# дня назад", other: "# дней назад" }),
  weeksAgo: weeks =>
    weeks === 1
      ? "На прошлой неделе"
      : counts(weeks, { one: "# неделю назад", few: "# недели назад", other: "# недель назад" }),
  inMonth: month => `В ${after(month)}`,
  failed: "Не сохранилось.",
  undoFailed: "Не отменилось.",
  duration: seconds => {
    const hours = Math.floor(seconds / 3600),
      minutes = Math.floor(seconds / 60);
    return hours ? counts(hours, hour) : minutes ? counts(minutes, minute) : "Меньше минуты";
  },
  played: time => `В игре: ${time}`,
  out: (day, month, time) => `Выйдет ${day} ${besideDay(month)}, ${time}`,
  now: "Уже вышла",
  invited: "Вас пригласили на тест",
  asked: "Вы попросились на тест",
  remove: "В вашем списке желаний. Убрать",
  play: game => `Играть в «${game}»`,
  history: (time, day) => `${time} · ${day}`,
  about: "Ваша лента учитывает, что вы смотрите, во что играете и что нажимаете.",
  parent: "Вы видите те же игры, что и все. Когда родитель согласится, лента начнёт узнавать, что вам нравится.",
  on: "Выключите, чтобы видеть те же игры, что и все.",
  off: "Выключено. Вы видите те же игры, что и все.",
  more: "Больше такого",
  less: "Меньше такого",
  nothing: "Пока ничего",
  watch: "Посмотрите несколько клипов, и лента начнёт узнавать.",
  fresh: "Начать ленту заново",
  starting: "Начинаем заново",
  started: "Лента начата заново",
  again: "Ваша лента начнётся заново, как в первый день.",
  removeChip: name => `Убрать: ${name}`,
} satisfies YouWords;
