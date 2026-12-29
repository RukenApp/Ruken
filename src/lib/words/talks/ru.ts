import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { TalkWords } from "./shape.ts";

const counts = countsIn("ru");
const talks = { one: "# обсуждение", few: "# обсуждения", other: "# обсуждений" };
const replies = { one: "# ответ", few: "# ответа", other: "# ответов" };

export const words = {
  title: "Обсудить игру", start: "Начать обсуждение", all: (count) => count === 1 ? counts(count, talks) : `Все ${counts(count, talks)}`,
  count: (count) => counts(count, talks),
  sortLabel: "Порядок обсуждений", stop: "Остановить",
  empty: "Обсуждений пока нет", tip: "Задайте вопрос или поделитесь советом.",
  sorts: { busy: "Активные", newest: "Новые", maker: "От автора" },
  maker: "Автор", pinned: "Закреплено", closed: "Закрыто автором",
  closedBy: (name) => `Кто закрыл обсуждение: ${name}. Новых ответов не будет.`,
  players: (game) => `Здесь могут отвечать те, кто играет в «${game}».`,
  replies: (count) => counts(count, replies),
  replying: (name) => `Кому: ${name}`,
  more: (count, name) => `Показать ещё ${counts(count, replies)}: ${name}`,
  started: (when) => `начато ${when}`, last: (when) => `последний ответ ${when}`,
  signIn: "Войдите, чтобы ответить", reply: "Ответить", change: "Изменить", changed: "· изменено", remove: "Удалить",
  name: "Дайте обсуждению название", missing: "Сначала дайте обсуждению название.", body: "Расскажите подробнее",
  bodyPlaceholder: "Задайте вопрос, поделитесь советом или смешным случаем.", bodyHint: "Пишите по-доброму. Это прочитают другие.",
  post: "Опубликовать", posting: "Публикуем", failed: "Не опубликовалось. Попробуйте ещё раз.",
  posted: "Ваше обсуждение опубликовано", deleted: "Ваше обсуждение удалено", hidden: "Ruken убрал это.",
  question: "О чём оно?", postTalk: "Опубликовать обсуждение", gone: "Этого обсуждения больше нет.", none: "Ответов пока нет",
  edit: "Изменить обсуждение", save: "Сохранить изменения", cancel: "Отмена", signStart: "Войдите, чтобы начать обсуждение",
  playFirst: (game) => `Чтобы начать обсуждение, сначала сыграйте в «${game}».`,
  write: "Напишите ответ", changing: "Вы меняете свой ответ", send: "Опубликовать ответ", share: "Поделиться",
  actionFailed: "Не получилось. Попробуйте ещё раз.",
  ago: agoIn("ru", "только что"),
} satisfies TalkWords;
