import { countsIn } from "../counts.ts";
import type { NoticesWords } from "./shape.ts";

const n = countsIn("pt-BR");

export const words = {
  locale: "pt-BR",
  title: "Avisos do Estúdio",
  tile: "Escolha o que mandamos por e-mail",
  back: "Estúdio",
  line: (email: string) =>
    `Tudo fica no seu Estúdio. Escolha o que também mandamos por e-mail para ${email}. Isto vale só para você, não para sua equipe.`,
  change: "Mudar meu e-mail",
  none: "Primeiro, adicione seu e-mail. Depois você pode escolher o que mandamos.",
  add: "Adicionar meu e-mail",
  soon: "E-mail, em até uma hora",
  daily: "E-mail, uma vez por dia",
  off: "Só no seu Estúdio",
  failed: "Não salvou. Confira o Wi‑Fi ou os dados móveis e tente de novo.",
  kinds: {
    help: "Um jogador precisa de ajuda",
    reports: "O que decidimos sobre denúncias",
    checks: "O Ruken analisou algo seu",
    oks: "Uma mudança precisa do seu sim",
    playtesters: "Alguém pediu para testar",
    reviews: "Novas avaliações",
    sales: "Vendas",
    team: "Alguém entrou na sua equipe",
    talks: "Novas conversas",
  },
  mail: {
    subject: "Notícias do seu Estúdio no Ruken",
    hello: "Veja o que há de novo.",
    lines: {
      help: (count: number, game: string) =>
        n(count, {
          one: `# jogador precisa de ajuda com ${game}.`,
          other: `# jogadores precisam de ajuda com ${game}.`,
        }),
      reports: (count: number) =>
        n(count, {
          one: "Há # resposta do Ruken sobre uma denúncia.",
          other: "Há # respostas do Ruken sobre denúncias.",
        }),
      checks: (_count: number, name: string) => `Há notícias do Ruken sobre ${name}.`,
      oks: (_count: number, game: string) => `Alguém mudou ${game}, e a mudança precisa do seu sim.`,
      playtesters: (count: number, game: string) =>
        n(count, { one: `# jogador pediu para testar ${game}.`, other: `# jogadores pediram para testar ${game}.` }),
      reviews: (count: number, game: string) =>
        n(count, { one: `${game} tem # nova avaliação.`, other: `${game} tem # novas avaliações.` }),
      sales: (count: number, game: string) =>
        n(count, { one: `Você vendeu # extra em ${game}.`, other: `Você vendeu # extras em ${game}.` }),
      team: (count: number, studio: string) =>
        n(count, { one: `# pessoa entrou em ${studio}.`, other: `# pessoas entraram em ${studio}.` }),
      talks: (count: number, game: string) =>
        n(count, { one: `${game} tem # nova conversa.`, other: `${game} tem # novas conversas.` }),
    },
    change: "Para escolher o que mandamos por e-mail:",
    look: "Ver",
    pick: "Escolher o que mandamos por e-mail",
    stop: "Parar de receber estes e-mails",
  },
  cli: {
    noEmail: "Primeiro, adicione um e-mail em ruken.io, em Ajustes.",
    young: "Isto é para pessoas com 18 anos ou mais.",
    missing: "Não encontramos isso.",
    pick: "Diga qual, e se é ligado ou desligado.",
  },
} satisfies NoticesWords;
