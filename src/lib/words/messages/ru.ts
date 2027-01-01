import type { MessageWords } from "./shape.ts";

// A text in Russian letters has room for 134 characters with its link and the names in it
// (src/features/accounts/text-words.ts), so these stay short.
export const words = {
  locale: "ru",
  letIn: {
    subject: "Вам открыт доступ",
    button: "Войти",
    body: (site: string) => `Ruken: вам открыт доступ. Войдите и играйте: ${site}/sign-in`,
  },
  onList: {
    subject: "Вы в очереди на Ruken",
    button: "Смотреть клипы",
    body: (site: string) =>
      `Вы в очереди. Мы впускаем людей понемногу и напишем на эту почту, когда подойдёт ваша. Пока ждёте, можно смотреть все клипы: ${site}/feed`,
  },
  already: {
    subject: "У вас уже есть аккаунт Ruken",
    button: "Войти",
    body: site => `Ruken: у вас уже есть аккаунт Ruken. Войдите или сбросьте пароль: ${site}/sign-in`,
  },
  passwordChanged: {
    subject: "Ваш пароль Ruken изменён",
    button: "Задать новый пароль",
    body: site => `Ruken: пароль изменён, выход выполнен везде. Это не вы? Задайте новый: ${site}/forgot-password`,
  },
  deleting: {
    subject: "Ваш аккаунт Ruken будет удалён",
    button: "Сохранить аккаунт",
    body: (site: string) =>
      `Ruken: аккаунт удалят через 14 дней. Передумали или это не вы? Войдите раньше: ${site}/sign-in`,
  },
  newSignIn: {
    subject: "Новый вход в ваш Ruken",
    button: "Задать новый пароль",
    device: { phone: "Телефон", tablet: "Планшет", computer: "Компьютер" },
    body: (site, where) =>
      `Ruken: новый вход в ваш аккаунт (${where}). Это не вы? Смените пароль: ${site}/forgot-password`,
  },
  signInPaused: {
    subject: "Вход в Ruken приостановлен",
    button: "Задать новый пароль",
    body: site =>
      `Ruken: много неверных паролей, вход закрыт на час. Это не вы? Смените пароль: ${site}/forgot-password`,
  },
  phoneChanged: {
    subject: "Ваш номер телефона на Ruken изменён",
    body: site => `Ваш номер телефона на Ruken изменён. Если это были не вы, откройте ${site}: там есть помощь.`,
  },
  emailChanged: {
    subject: "Ваша почта на Ruken изменена",
    body: site => `Ваша почта на Ruken изменена. Если это были не вы, откройте ${site}: там есть помощь.`,
  },
  parent: {
    button: "Ответить",
    subject: name => `${name} спрашивает вас о Ruken`,
    body: (name, link) =>
      `Ваш подросток ${name} просит ленту Ruken, которая изучает личные вкусы. Ответьте «да» или «нет»: ${link}`,
  },
  code: {
    subject: "Ваш код Ruken",
    body: code =>
      `Ваш код Ruken: ${code}. Он показывает нам, что это вы, и работает 10 минут. Никому его не сообщайте. Если вы его не просили, ничего делать не нужно.`,
  },
  texts: {
    playtest: (game, link) => `Ruken: вы участвуете в тесте ${game}. ${link} Ответьте STOP, чтобы отключить.`,
    extra: (maker, extra, game, link) =>
      `Ruken: ${extra} — новое в ${game}, автор ${maker}. ${link} Ответьте STOP, чтобы отключить.`,
    wishlist: (game, link) => `Ruken: вышла ${game} из вашего списка желаний. ${link} Ответьте STOP, чтобы отключить.`,
    answer: link => `Ruken: вам ответил человек из Ruken. ${link} Ответьте STOP, чтобы отключить.`,
  },
} satisfies MessageWords;
