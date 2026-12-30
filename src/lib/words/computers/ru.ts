import { countsIn } from "../counts.ts";
import type { ComputersWords } from "./shape.ts";

const counts = countsIn("ru");

export const words = {
  defaultName: "Компьютер",
  somewhere: "место неизвестно",
  warning: here => `Где вы сейчас: ${here}. Если вы не вводили только что npx @ruken/cli sign-in, нажмите «Нет».`,
  title: "Дать этому компьютеру доступ к вашему Ruken?",
  type: "Дать компьютеру доступ к вашему Ruken?",
  instructions: "Введите npx @ruken/cli sign-in на компьютере. Он покажет код. Введите этот код здесь.",
  code: "Ваш код",
  named: name => `Он называет себя: ${name}`,
  from: (place, seconds) => {
    const ago =
      seconds < 60
        ? counts(seconds, { one: "# секунду", few: "# секунды", other: "# секунд" })
        : counts(Math.floor(seconds / 60), { one: "# минуту", few: "# минуты", other: "# минут" });
    return `Откуда запрос: ${place}, ${ago} назад.`;
  },
  caution: "Нажимайте «Да», только если вы сами только что ввели npx @ruken/cli sign-in.",
  yes: "Да",
  no: "Нет",
  done: "Можно закрыть эту страницу и вернуться в терминал.",
  see: "Ваши компьютеры",
  refused: "Хорошо",
  stopped: "У этого компьютера нет доступа к вашему Ruken.",
  back: "Назад к аккаунту",
  problem: {
    wrong: "Неверный код. Запустите npx @ruken/cli sign-in ещё раз.",
    ran_out: "Срок кода истёк. Запустите npx @ruken/cli sign-in ещё раз.",
    answered: "На этот код уже ответили. Запустите npx @ruken/cli sign-in ещё раз.",
    too_many_wrong: "Слишком много неверных кодов. Подождите 10 минут и попробуйте ещё раз.",
    too_many_computers: "У вас уже 20 компьютеров. Сначала уберите один.",
    too_many_keys: "У вас уже 20 ключей. Сначала уберите один.",
    no_role: "Вы больше не можете дать такой доступ. Выберите заново, что ему можно.",
    limited: "Слишком много попыток. Подождите немного и попробуйте ещё раз.",
  },
} satisfies ComputersWords;
