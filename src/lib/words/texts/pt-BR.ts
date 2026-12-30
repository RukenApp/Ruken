import { countsIn } from "../counts.ts";
import type { TextWordsShape } from "./shape.ts";

const n = countsIn("pt-BR");

export const words = {
  locale: "pt-BR",
  title: "SMS que mandamos",
  line: "Escolha o que mandamos por SMS. Os códigos para entrar sempre chegam.",
  kinds: {
    playtest: { title: "Convites para testar", line: "Quando um autor deixa você entrar" },
    answer: { title: "Respostas do Ruken", line: "Quando uma pessoa do Ruken responde a você" },
    extra: { title: "Novos extras", line: "Em jogos que você tem" },
    wishlist: { title: "Lançamentos da sua lista de desejos", line: "" },
  },
  stopped: {
    title: "Você mandou STOP por SMS, então estes estão desligados",
    line: "Mande START por SMS para o mesmo número e depois ligue o que quiser.",
    account:
      "Até lá, também não podemos mandar SMS sobre sua conta, como quando sua senha muda. Os códigos para entrar continuam chegando.",
  },
  fine: "No máximo um link em cada SMS, sempre do ruken.io. Responda STOP a qualquer SMS para parar todos. Sua operadora pode cobrar por mensagens e dados.",
  failed: "Não salvou. Confira o Wi‑Fi ou os dados móveis e tente de novo.",
  count: (on: number) => (on === 0 ? "Desligados" : n(on, { one: "# ligado", other: "# ligados" })),
} satisfies TextWordsShape;
