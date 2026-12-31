import { ADULT_AGE } from "../../account-rules.ts";
import type { CompanyWordsShape } from "./shape.ts";

const plays = "Uma pessoa joga cada jogo antes de ele sair.";
const ages = `O Ruken é para pessoas a partir de ${ADULT_AGE} anos.`;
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
    ages,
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
  news: {
    title: "Notícias - Ruken",
    headline: "Notícias",
    intro: "O que há de novo no Ruken.",
    postTitle: (name: string) => `${name} - Ruken`,
    /** `main` is what each post's blue button says, and `more` its last link. posts.ts says where both go. */
    posts: {
      friends: {
        title: "Sua própria página, e amigos",
        line: "Siga alguém que segue você de volta e vocês viram amigos.",
        main: "Criar sua página",
        text: [
          "Agora todo mundo no Ruken tem uma página, com nome, uma imagem e uma frase sobre si. Você pode tirar a sua do ar quando quiser.",
          "Siga alguém que segue você de volta e vocês viram amigos. Amigos podem mandar jogos uns para os outros. Eles também podem ver o que você está jogando, e você pode desligar isso em Ajustes.",
          "Você pode silenciar ou bloquear qualquer pessoa. Nunca avisamos a ela.",
        ],
      },
      open: {
        title: "O Ruken abriu",
        line: "Jogos rápidos e divertidos no navegador, e uma pessoa joga cada um antes de ele sair.",
        main: "Ver os jogos",
        more: "Como escolhemos",
        text: [
          "O Ruken está aberto em ruken.io. É um lugar para encontrar jogos rápidos e divertidos e jogar direto no navegador, no celular, no tablet ou no computador.",
          `${plays} Não há anúncios nem nada para baixar.`,
          "O primeiro jogo é Floor Fifty. Quique mais alto, corram juntos.",
          "Criar a conta é grátis até o lançamento, e não pedimos cartão.",
        ],
      },
      studio: {
        title: "Envie seu jogo pelo Estúdio",
        line: "Adicione seu jogo passo a passo, experimente e envie para análise.",
        main: "Enviar seu jogo",
        more: "Ler o guia do autor",
        text: [
          "Agora os autores podem enviar um jogo pelo Estúdio. Ele pergunta uma coisa de cada vez: o nome do jogo, os arquivos no GitHub, clipes de alguém jogando e o que tem nele.",
          "Você pode experimentar seu jogo antes e depois apertar Enviar para análise. Nada sai até uma pessoa jogar. Se algo precisar de correção, a nota diz o quê.",
        ],
      },
    },
  },
  press: {
    title: "Kit de imprensa - Ruken",
    headline: "Kit de imprensa",
    intro: "Nosso nome, nossas cores e nossas telas, prontos para usar.",
    short: "O Ruken em um parágrafo",
    copy: "Copiar",
    paragraph: `O Ruken é um site de jogos rápidos e divertidos. Você encontra um jogo e joga direto no navegador, no celular, no tablet ou no computador. ${plays} ${ages} Não há anúncios. O Ruken é grátis até o lançamento. O Ruken também está fazendo oito jogos próprios. Quando saírem, serão grátis para sempre, sem precisar entrar.`,
    know: "Bom saber",
    facts: {
      name: { label: "Nome", text: "Ruken" },
      where: { label: "Onde", text: "ruken.io" },
      since: "Aberto desde",
      first: { label: "Primeiro jogo", text: "Floor Fifty" },
      age: { label: "Idade", text: `${ADULT_AGE} anos ou mais` },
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
    taken: (day: string) => `Capturadas em ruken.io em ${day}`,
    shots: {
      "home-computer": {
        line: "A página inicial, em um computador",
        alt: "A página inicial em um computador, com Floor Fifty como nossa escolha",
      },
      "feed-computer": { line: "O feed, em um computador", alt: "O feed em um computador, mostrando Floor Fifty" },
      "game-computer": {
        line: "A página de um jogo, em um computador",
        alt: "A página de Floor Fifty em um computador",
      },
      "maker-computer": {
        line: "A página de um autor, em um computador",
        alt: "A página do autor de Floor Fifty em um computador",
      },
      "home-phone": {
        line: "A página inicial, em um celular",
        alt: "A página inicial em um celular, com Floor Fifty como nossa escolha",
      },
      "feed-phone": { line: "O feed, em um celular", alt: "O feed em um celular, mostrando Floor Fifty" },
      "game-phone": { line: "A página de um jogo, em um celular", alt: "A página de Floor Fifty em um celular" },
      "maker-phone": {
        line: "A página de um autor, em um celular",
        alt: "A página do autor de Floor Fifty em um celular",
      },
    },
  },
  licenses: {
    title: "Licenças - Ruken",
    description: "O código, as fontes e os ícones de outras pessoas usados no Ruken, e suas licenças.",
    headline: "Feito com o trabalho de outras pessoas",
    intro:
      "O Ruken é feito com código, fontes e ícones que outras pessoas compartilham. Obrigado a todas elas. Aqui estão os nomes e as licenças.",
    site: { title: "No site", text: "O que seu navegador baixa quando você abre o Ruken.", way: "Ler a lista do site" },
    computer: {
      title: "No app para computador",
      text: "O que vem dentro do Ruken para Windows, Mac e Linux.",
      way: "Ler a lista do app para computador",
    },
    phone: {
      title: "No app para Android",
      text: "O que vem dentro do Ruken para celulares Android.",
      way: "Ler a lista do app para Android",
    },
    code: {
      title: "O código do Ruken",
      text: "A maior parte está no GitHub para qualquer pessoa ler. A licença que está lá diz o que você pode fazer com ele.",
      way: "Ver o código no GitHub",
    },
    names: {
      title: "Nomes e logotipos",
      text: "Os nomes e logotipos de outras empresas que aparecem no Ruken são delas. Aparecer aqui não quer dizer que elas trabalham com a gente.",
    },
  },
} satisfies CompanyWordsShape;
