import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { HistoryWords } from "./shape.ts";

const counts = countsIn("ru");
const extra = (name: string) => (name ? `дополнение «${name}»` : "дополнение");
const ofExtra = (name: string) => (name ? `дополнения «${name}»` : "дополнения");
const you = "Вы";

// A line is a name, a space and what was done: "Вы — изменено в «Moss Runner»: жанр". No verb has to fit a man, a woman and "Вы".
export const words = {
  locale: "ru",
  ago: agoIn("ru", "только что"),
  rooms: {
    back: "Ваши игры",
    studio: (people, games) =>
      `Ваша студия · ${people === 1 ? "только вы" : counts(people, { one: "# человек", few: "# человека", other: "# человек" })} · ${counts(games, { one: "# игра", few: "# игры", other: "# игр" })}`,
    tile: "Ваша студия",
    tileLine: "команда, помощники и история",
    tileOwner: "название, команда, помощники и история",
    tileOwn: "Имя, ИИ-помощники, ключи и история",
    team: "Команда",
    start: "Только вы · создайте студию с командой",
    asked: (names, n) =>
      n
        ? `${names} · ${counts(n, { one: "ждёт # приглашение", few: "ждут # приглашения", other: "ждут # приглашений" })}`
        : names,
    page: "Название, адрес и страница",
    helpers: "ИИ-помощники и ключи",
    keys: n => (n === 0 ? "Ключей пока нет" : counts(n, { one: "# ключ", few: "# ключа", other: "# ключей" })),
    github: "версии с GitHub",
    history: "История",
    historyLine: "Что изменилось и кто это сделал",
  },
  page: {
    title: "История",
    lede: "Всё, что меняли в ваших играх, начиная с нового. Почти всё владелец может отменить.",
    ledeOwn: "Что изменилось в ваших играх, начиная с нового. Почти всё можно отменить.",
    kept: "Каждое изменение мы храним год. Языков и версий, которые выбирают игроки, здесь пока нет.",
    empty: "Изменений пока нет",
    emptyLine: "Здесь появится то, что меняете вы или ваша команда.",
    emptyOwn: "Здесь появится то, что вы меняете.",
    see: "Посмотреть",
    undo: "Отменить",
    undone: "Отменено",
    more: "Показать ещё",
    moreFailed: "Не загрузилось. Проверьте Wi-Fi или мобильный интернет и попробуйте ещё раз.",
    seeOf: title => `Посмотреть: ${title}`,
    undoOf: title => `Отменить: ${title}`,
  },
  who: {
    you,
    left: "Бывший участник команды",
    yours: "Ваш ИИ-помощник",
    of: name => `ИИ-помощник (${name})`,
    using: key => `с ключом «${key}»`,
    github: "GitHub",
  },
  parts: {
    name: "название",
    one_line: "одна строка",
    about: "об игре",
    kind: "жанр",
    facts: "полезно знать",
    other_websites: "сайты",
    files: "файлы игры",
    age_rating: "возрастная оценка",
    release: "день выхода",
    page_look: "цвета страницы",
    banner: "баннер",
    clips: "клипы",
    pictures: "картинки",
  },
  did: {
    part: (game, part) => `— изменено в «${game}»: ${part}`,
    noBanner: game => `— баннер убран со страницы «${game}»`,
    news: {
      added: title => `— новость «${title}» написана`,
      changed: title => `— новость «${title}» изменена`,
      gone: title => `— новость «${title}» удалена`,
    },
    extra: {
      added: name => `— в магазин добавлено ${extra(name)}`,
      changed: name => `— изменено ${extra(name)}`,
      price: name => `— изменена цена ${ofExtra(name)}`,
      gone: name => `— удалено ${extra(name)}`,
      off: name => `— убрано из магазина ${extra(name)}`,
      on: name => `— возвращено в магазин ${extra(name)}`,
    },
    award: {
      added: name => `— добавлено достижение «${name}»`,
      changed: name => `— изменено достижение «${name}»`,
      gone: name => `— удалено достижение «${name}»`,
      off: name => `— больше не выдаётся достижение «${name}»`,
    },
    sent: (version, game) =>
      version ? `— отправлена версия ${version} игры «${game}»` : `— «${game}» отправлена на проверку`,
    used: (version, back) => `— ${back ? "возврат к версии" : "переход к версии"} ${version}`,
    state: {
      draft: game => `— добавлена игра «${game}»`,
      taken_off: game => `— «${game}» убрана с Ruken`,
      live: game => `— «${game}» возвращена на Ruken`,
      thrown_away: game => `— «${game}» удалена`,
    },
    joined: "теперь в команде",
    undid: (whose, what) => `— отмена: ${`${whose} ${what}`.trim()}`,
    yourOwn: "ваше",
    their: name => `правка (${name}) —`,
    nobodys: "это",
    change: {
      extra: name => `изменение ${ofExtra(name)}`,
      price: name => `изменение цены ${ofExtra(name)}`,
      award: name => `изменение достижения «${name}»`,
      news: title => `изменение новости «${title}»`,
      part: part => `изменение (${part})`,
    },
  },
  line: {
    ok: who => (who === you ? "вы согласились" : `согласие: ${who}`),
    checked: "проверено Ruken",
    waits: "у игроков этого ещё нет",
    role: role => role,
    team: "поменять можно в разделе «Команда»",
    arrow: (before, after) => `${before} → ${after}`,
  },
  seen: {
    before: "раньше",
    after: "теперь",
    empty: "Пока ничего",
    gone: "Удалено",
    done: "Готово",
    game: "Игра",
    inStore: "В магазине",
    outOfStore: "Не в магазине",
    title: change => change[0]!.toUpperCase() + change.slice(1),
    name: "Название",
    words: "Что написано",
    price: "Цена",
    lastDay: "Последний день",
    how: "Как получить",
    secret: "Секретное",
    yes: "Да",
    no: "Нет",
    update: "Новость",
    colours: "Цвета и шрифт заголовка",
    own: "Обычные цвета Ruken",
  },
  undo: {
    ask: change => `Отменить? ${change[0]!.toUpperCase()}${change.slice(1)}`,
    now: "Игроки сразу увидят то, что было раньше. Для возврата проверка не нужна. Ваша команда увидит это в истории.",
    nowOwn: "Игроки сразу увидят то, что было раньше. Для возврата проверка не нужна.",
    unsent: "До игроков это изменение не дошло, поэтому для них ничего не поменяется.",
    check:
      "То, что было раньше, будет ждать у игры, пока вы не отправите это на проверку. До этого у игроков всё останется как есть.",
    yes: "Отменить изменение",
    keep: "Оставить",
    busy: "Отменяем",
    failed: "Не отменилось. Проверьте Wi-Fi или мобильный интернет и попробуйте ещё раз.",
    done: "Всё снова как было.",
    waits: "Всё снова как было. Отправьте на проверку с экрана игры.",
  },
  wrong: {
    newer:
      "С тех пор это меняли ещё раз, поэтому отсюда отменить нельзя. Сначала отмените самое новое изменение или поменяйте всё в самой игре.",
    sendYourself:
      "С этим ключом можно менять ваши игры, но нельзя отправлять их на проверку. Посмотрите в студии, что нового, и отправьте оттуда.",
    many: "Подождите минуту и попробуйте ещё раз.",
    closed: "Не можем это найти.",
  },
  cli: {
    row: (id, title, line, undo) =>
      `${id === null ? "" : `#${id} `}${title}\n    ${line}${undo ? " · можно отменить" : ""}`,
    none: "Изменений пока нет.",
    undone: "Всё снова как было. Если изменение уже было у игроков, отправьте игру на проверку.",
  },
} satisfies HistoryWords;
