import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { VersionWords } from "./shape.ts";

const counts = countsIn("ru");
const connection = "Проверьте Wi-Fi или мобильный интернет и попробуйте ещё раз.";
const didntSend = "Не отправилось. " + connection;
/** As it stands before "назад" and after "уже": "1 неделю". */
const span = (days: number) =>
  days < 7
    ? counts(days, { one: "# день", few: "# дня", other: "# дней" })
    : days < 30
      ? counts(Math.floor(days / 7), { one: "# неделю", few: "# недели", other: "# недель" })
      : days < 365
        ? counts(Math.floor(days / 30), { one: "# месяц", few: "# месяца", other: "# месяцев" })
        : counts(Math.floor(days / 365), { one: "# год", few: "# года", other: "# лет" });
const ago = (days: number) => (days < 1 ? "сегодня" : span(days) + " назад");

export const words = {
  ago,
  zip: {
    computer: "На моём компьютере",
    hint: "Перетащите сюда .zip, внутри которого есть index.html.",
    limit: "До 500 МБ. Игра должна запускаться в браузере.",
    pick: "Выбрать .zip",
    drop: "или перетащите его сюда",
    sending: name => `Отправляем ${name}`,
    progress: (sent, all) => `${sent} из ${all}`,
    opening: "Открываем…",
    stop: "Остановить",
    done: "Отправлено. Игра запускается.",
    change: "Изменить",
    another: "Выбрать другой",
    retry: "Ещё раз",
    failed: "Не отправилось",
    failedLine: connection,
    big: size => `Он занимает ${size}`,
    bigLine: "Игра может занимать до 500 МБ. Уменьшите её и выберите архив снова.",
    refused: "Этот .zip не подходит",
    noIndex: "В нём нет index.html. Положите index.html в верхнюю папку .zip и выберите его снова.",
    notZip: "Выберите файл, который заканчивается на .zip.",
    broken: "Не удалось открыть этот .zip. Создайте его заново и выберите снова.",
    locked: "На этом .zip стоит пароль. Создайте архив без пароля и выберите его снова.",
    link: path => `${path} — это ссылка на другой файл. Положите в .zip сам файл и выберите архив снова.`,
    lfs: path =>
      `${path} хранится в Git LFS, поэтому самого файла в .zip нет. Положите его туда и выберите архив снова.`,
    expired: "Отправка заняла слишком много времени. Выберите .zip снова.",
  },
  send: {
    title: "Новая версия",
    line: "Отправьте самые новые файлы. У игроков останется прежняя версия, пока мы не проверим новую.",
    have: "Сейчас у игроков",
    newest: label => `Самое новое на GitHub, станет ${label}`,
    ago: agoIn("ru", "только что"),
    noGit: label => `GitHub не подключён. Перетащите сюда .zip, внутри которого есть index.html. Он станет ${label}.`,
    git: "GitHub сейчас не отвечает. Самые новые файлы всё равно можно отправить.",
    post: "Написать об этом в «Что нового»",
    postLine: "Когда версия выйдет, на странице игры появится:",
    change: "Изменить текст",
    postTitle: "Заголовок",
    body: "Что нового",
    letters: (n, of) => `Знаков: ${n} из ${of}.`,
    send: "Отправить на проверку",
    sending: "Отправляем…",
    retry: "Ещё раз",
    failed: didntSend,
    needZip: "Сначала выберите .zip с самыми новыми файлами.",
  },
  list: {
    title: "Версии",
    line: "Все версии, которые вы отправляли. Попробуйте любую, отправьте новую или вернитесь к старой одним нажатием.",
    send: "Отправить самую новую",
    tile: label => `У игроков ${label}`,
    tileNone: "Отправьте новую или вернитесь к старой",
    named: (label, name) => `${label} · «${name}»`,
    first: label => `${label} · Первая версия`,
    live: "Опубликовано",
    waiting: "Ждёт проверки",
    waits: days => `Отправлено ${ago(days)} · ждёт проверки`,
    has: (days, size) =>
      days < 1 ? `Она у игроков · с сегодняшнего дня · ${size}` : `Она у игроков уже ${span(days)} · ${size}`,
    before: (days, size) => `${ago(days)[0]!.toUpperCase()}${ago(days).slice(1)} · ${size}`,
    unused: (days, size) => `Отправлено ${ago(days)} · у игроков не было · ${size}`,
    sentBack: days => `Возвращено ${ago(days)}`,
    again: "Отправить снова",
    try: "Попробовать",
    back: "Вернуться к этой",
    forward: "Перейти к этой",
    one: "Когда вы отправите новую версию, старая появится здесь, и к ней можно будет вернуться.",
    note: "После возврата сохранения продолжают работать. Каждая версия хранится год.",
    askBack: label => `Вернуться к ${label}?`,
    askForward: label => `Перейти к ${label}?`,
    ask: (label, from, back) =>
      `Игроки сразу получат ${label}. Мы уже проверяли эту версию, поэтому ждать нас не нужно. ${back ? "Перейти обратно" : "Вернуться"} к ${from} можно в любое время.`,
    yesBack: label => `Вернуться к ${label}`,
    yesForward: label => `Перейти к ${label}`,
    keep: label => `Оставить ${label}`,
    now: label => `У игроков снова ${label}.`,
    failedBack: label => `Вернуться не получилось. У игроков всё ещё ${label}.`,
    failedForward: label => `Перейти не получилось. У игроков всё ещё ${label}.`,
  },
  notReady: "Без проверки игроки не могут снова получить эту версию. Отправьте её файлы как новую версию.",
} satisfies VersionWords;
