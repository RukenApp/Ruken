import { countsIn } from "../counts.ts";
import type { ReviewWords } from "./shape.ts";

const counts = countsIn("ru");
const reviews = { one: "# отзыв", few: "# отзыва", other: "# отзывов" };
const hours = { one: "# час", few: "# часа", other: "# часов" };

export const words = {
  changeShort: "Изменить",
  beKind: "Пишите по-доброму. Это прочитают другие.",
  saveFailed: "Не сохранилось.",
  checkConnection: "Проверьте Wi-Fi или мобильный интернет и попробуйте ещё раз.",
  title: "Отзывы",
  mine: "Ваш отзыв",
  write: "Написать отзыв",
  change: "Изменить отзыв",
  save: "Сохранить изменения",
  remove: "Удалить мой отзыв",
  pick: "Выберите звезду",
  missing: "Сначала выберите, сколько звёзд.",
  stars: ["не для меня", "нормально", "хорошо", "очень хорошо", "обожаю"],
  friend: "Вы бы посоветовали её другу?",
  yes: "Да",
  no: "Нет",
  helpful: "Полезно?",
  posted: "Ваш отзыв опубликован",
  saved: "Сохранено",
  deleted: "Ваш отзыв удалён",
  failed: "Не отправилось.",
  how: "Сколько звёзд?",
  post: "Опубликовать отзыв",
  thought: "Что вы о ней думаете?",
  placeholder: "Что понравилось? Что можно улучшить?",
  maker: "Автор",
  makerNote: "Оставить отзыв на свою игру нельзя.",
  count: n => counts(n, reviews),
  allCount: n => (n === 1 ? "Все отзывы" : `Все ${counts(n, reviews)}`),
  time: s =>
    s < 3600
      ? counts(Math.floor(s / 60), { one: "# минута", few: "# минуты", other: "# минут" })
      : counts(Math.floor(s / 3600), hours),
  played: time => `Время в игре: ${time}`,
  show: time => `Показать моё время в игре: ${time}`,
  picked: (stars, description) => `${stars}: ${description}`,
  takenDown: "Ruken убрал это.",
  none: "Отзывов пока нет",
  loadFailed: "Отзывы не загрузились",
  all: "Все отзывы",
  more: "Показать ещё отзывы",
  noScore: "Оценки пока нет",
  threshold: "Оценка появится после 3 отзывов.",
  fresh: "Новое",
  loved: "Игроки её обожают",
  fromPlaytest: "Из теста",
  changed: "изменено",
  keepPlaying: "Играть дальше",
  sort: { helpful: "Самые полезные", newest: "Самые новые", lowest: "Сначала низкие", playtest: "От тестировщиков" },
  wait: minutes =>
    `Отзыв можно написать после 15 минут игры. ${counts(minutes, { one: "Осталась # минута", few: "Осталось # минуты", other: "Осталось # минут" })}.`,
  recommend: percent => `${percent}% посоветовали бы другу`,
} satisfies ReviewWords;
