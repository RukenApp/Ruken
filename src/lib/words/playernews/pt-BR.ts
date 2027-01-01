import type { PlayerNewsWords } from "./shape.ts";

export const words = {
  locale: "pt-BR",
  title: "E-mails que mandamos",
  line: (email: string) => `Escolha o que mandamos para ${email}. Os e-mails sobre sua conta sempre chegam.`,
  kinds: {
    playtest: { title: "Testes", line: "Quando você entra em um" },
    wishlist: { title: "Sua lista de desejos", line: "Quando um jogo dela sai" },
    follow: { title: "Autores que você segue", line: "Quando um deles lança um jogo novo" },
  },
  failed: "Não salvou. Confira o Wi‑Fi ou os dados móveis e tente de novo.",
  count: (on: number) => (on === 0 ? "Desligados" : on === 1 ? "1 ligado" : `${on} ligados`),
  stop: {
    title: "Parar de receber estes e-mails?",
    player: "Não vamos mais mandar e-mails com novidades sobre jogos nem sobre os autores que você segue.",
    maker: "Não vamos mais mandar e-mails sobre seus jogos nem sobre seu estúdio.",
    still: "Códigos e avisos sobre sua conta continuam chegando.",
    press: "Parar de receber estes e-mails",
    done: "Pronto, paramos",
    line: "Não vamos mais mandar e-mails sobre isso.",
    back: "Ligar alguns de novo",
  },
  mail: {
    subject: "Notícias dos seus jogos no Ruken",
    playtest: (game: string) => `Você está no teste de ${game}`,
    wishlist: (game: string) => `${game}, da sua lista de desejos, já saiu`,
    follow: (game: string) => `Novidade de um autor que você segue: ${game}`,
    hello: "Veja o que há de novo.",
    change: "Para escolher o que mandamos por e-mail:",
    open: (game: string) => `Abrir ${game}`,
    pick: "Escolher o que mandamos por e-mail",
    stop: "Parar de receber estes e-mails",
  },
} satisfies PlayerNewsWords;
