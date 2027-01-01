import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { GamePageWords } from "./shape.ts";

const counts = countsIn("ru");

export const words = {
  translated: { from: "Переведено с английского", original: "Показать оригинал", again: "Показать перевод" },
  gameReport: {
    title: "Пожаловаться на игру",
    signedOut: "Войдите, чтобы пожаловаться на игру.",
    own: "На свою игру пожаловаться нельзя.",
    limited: "Вы отправили слишком много жалоб. Попробуйте позже.",
    failed: "Не удалось принять вашу жалобу. Попробуйте ещё раз.",
    saved: "Вы пожаловались на эту игру.",
    change: "Сохранить изменения",
    withdraw: "Отозвать жалобу",
    kept: "Не удалось отозвать вашу жалобу. Попробуйте ещё раз.",
    note: "Расскажите подробнее (необязательно)",
    thanks: "Спасибо.",
    soon: "Мы посмотрим.",
  },
  playtestNotes: {
    ask: "Попроситься на тест",
    asked: "Вы попросились на тест",
    tell: "Мы сообщим, если вас выберут.",
    stop: "Отозвать просьбу",
    question: "Отозвать просьбу о тесте?",
    keep: "Оставить просьбу",
    again: maker => `Автор ${maker} больше её не увидит. Попроситься снова можно позже.`,
    picked: "Вы участвуете в тесте",
    free: "Бесплатно до открытия Ruken.",
    early: maker => `Вас выбирает автор ${maker}. Играйте раньше всех.`,
    leave: "Выйти из теста",
    leaving: "Выйти из теста?",
    stay: "Остаться",
    later: name => `Вы сможете играть в «${name}», когда игра выйдет.`,
    declined: "Не в этот раз",
    other: maker => `У автора ${maker} уже есть другие тестировщики. Вы сможете играть, когда игра выйдет.`,
    soon: day => `Выйдет ${day}`,
  },
  help: maker => `Помощь от автора ${maker}`,
  bell: game => `Получать новости о «${game}»`,
  unreposted: "Репост убран",
  comesOut: (date, time) => `Выйдет ${date}, ${time}`,
  today: (time, hours, minutes) =>
    `Выйдет сегодня в ${time} · через ` +
    [
      hours && counts(hours, { one: "# час", few: "# часа", other: "# часов" }),
      (minutes || !hours) && counts(minutes, { one: "# минуту", few: "# минуты", other: "# минут" }),
    ]
      .filter(Boolean)
      .join(" "),
  also: "Ещё",
  needsPad: "Чтобы играть здесь, нужен геймпад.",
  under: size => `Меньше ${size}`,
  updated: when => `Обновлено ${when}`,
  ago: agoIn("ru", "только что"),
  comes: "Выйдет",
  played: "сыграли",
  noDownload: "Без скачивания",
  own: { title: "Это ваша игра", line: "Вы видите то же, что и игроки.", edit: "Изменить в студии" },
  retired: "Больше не выдаётся",
  few: "Есть меньше чем у 10",
  outNow: "Уже вышла! Она была в вашем списке желаний.",
  report: {
    review: "Пожаловаться на отзыв",
    answer: "Пожаловаться на ответ",
    talk: "Пожаловаться на обсуждение",
    reply: "Пожаловаться на ответ",
    change: "Сохранить изменения",
    withdraw: "Отозвать жалобу",
    reasons: {
      not_for_kids: "Не подходит детям",
      hateful: "Оскорбляет или разжигает ненависть",
      scam: "Это обман или у меня просят пароли",
      private_info: "Раскрывает чьи-то личные данные",
    },
  },
} satisfies GamePageWords;
