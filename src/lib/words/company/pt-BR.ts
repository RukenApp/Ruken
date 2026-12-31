import { ADULT_AGE } from "../../account-rules.ts";
import type { CompanyWordsShape } from "./shape.ts";

const plays = "Uma pessoa joga cada jogo antes de ele sair.";
const floorFifty = "Floor Fifty: corredores quicando de plataforma em plataforma sobre uma cidade ao anoitecer";

export const words = {
  /** Who looks at a game, said two ways as in ../makerpages. check.ts picks. */
  looks: {
    person: "Uma pessoa joga cada jogo que entra. Nenhum jogo sai sem isso.",
    ai: "Nossa IA olha primeiro e recusa só os casos óbvios, como um jogo que não abre ou que tem anúncios. Uma pessoa joga todo o resto.",
  },
  see: "Ver os jogos",
  join: "Criar conta grátis",
  choose: "Como escolhemos",
  floorFifty,
  about: {
    title: "Sobre - Ruken",
    description: "O Ruken é um lugar para encontrar jogos rápidos e divertidos e jogar direto no navegador.",
    headline: "O que é o Ruken?",
    intro: `O Ruken é um lugar para encontrar jogos rápidos e divertidos e jogar direto no navegador. ${plays}`,
    anyone: "Você não precisa ser gamer.",
    ages: `O Ruken é para pessoas a partir de ${ADULT_AGE} anos.`,
    short:
      "Jogos curtos e bons para o ônibus, o sofá ou o intervalo. Veja alguns segundos primeiro. Jogue os que você gostar. Cinco minutos ou uma hora, e pare quando quiser.",
    /** The sentence from `looks` comes before `getsIn`. */
    picky: "Por que somos exigentes",
    getsIn: "Só os bons entram, e estar aqui quer dizer alguma coisa.",
    who: "Quem faz os jogos",
    makers:
      "Os autores. Os jogos continuam sendo deles. O Ruken também está fazendo oito jogos próprios. Quando saírem, serão grátis para sempre, sem precisar entrar.",
    forMakers: "Para autores",
    never: "O que nunca fazemos",
    // Help says these four in the same words.
    nevers: [
      "O Ruken não tem anúncios.",
      "Não vendemos seus dados.",
      "Ninguém pode pagar para um jogo subir no feed.",
      "Todos os números que mostramos, como partidas e curtidas, vêm de pessoas reais.",
    ],
    open: "Feito às claras.",
    code: "A maior parte do código do Ruken está no GitHub para qualquer pessoa ler. As partes que escolhem o que aparece no seu feed e barram trapaças ficam privadas.",
    seeCode: "Ver o código no GitHub",
    github: "https://github.com/RukenApp/Ruken",
    close: "Veja com seus próprios olhos.",
  },
  press: {
    title: "Kit de imprensa - Ruken",
    headline: "Kit de imprensa",
    intro: "Nosso nome, nossas cores e nossas telas, prontos para usar.",
    short: "O Ruken em um parágrafo",
    copy: "Copiar",
    paragraph: `O Ruken é um site de jogos rápidos e divertidos. Você encontra um jogo e joga direto no navegador, no celular, no tablet ou no computador. ${plays} Não há anúncios. O Ruken é grátis até o lançamento. O Ruken também está fazendo oito jogos próprios. Quando saírem, serão grátis para sempre, sem precisar entrar.`,
    know: "Bom saber",
    facts: {
      name: { label: "Nome", text: "Ruken" },
      where: { label: "Onde", text: "ruken.io" },
      since: "Aberto desde",
      first: { label: "Primeiro jogo", text: "Floor Fifty" },
      getsIn: "Como os jogos entram",
      price: { label: "Preço", text: "Grátis até o lançamento" },
    },
    logo: "Logo",
    logos: {
      white: { get: "Logo branco", alt: "Ruken em branco" },
      green: { get: "Logo verde", alt: "Ruken em verde" },
      icon: { get: "Ícone", alt: "O ícone do Ruken" },
    },
    colours: "Cores",
    /** By their names in src/lib/ui/tokens.css, which has their codes. */
    named: {
      felt: "Verde-ardósia escuro",
      "felt-raised": "Verde sombrio",
      pay: "Azul",
      "pay-light": "Azul-real claro",
      sage: "Verde-glauco",
      chalk: "Branco",
    },
    screens: "Telas",
    taken: "Capturadas em ruken.io em 22 de dezembro de 2026",
    computer: { line: "O feed, em um computador", alt: "O feed em um computador, mostrando Floor Fifty" },
    phone: { line: "O feed, em um celular", alt: "O feed em um celular, mostrando Floor Fifty" },
  },
} satisfies CompanyWordsShape;
