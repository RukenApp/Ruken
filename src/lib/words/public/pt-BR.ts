import type { PublicWordsShape } from "./shape.ts";

export const words = {
  skip: "Pular para a página",
  menu: {
    name: "Principal", open: "Menu", close: "Fechar o menu",
    explore: "Explorar", home: "Início", choose: "Como escolhemos", makers: "Para autores", more: "Mais",
    help: "Ajuda", makerHelp: "Ajuda para autores",
    ruken: "Ruken", about: "Sobre", news: "Notícias", press: "Kit de imprensa", apps: "Baixe os apps",
    smallPrint: "Letras miúdas", terms: "Termos", privacy: "Privacidade", cookies: "Cookies", agreement: "Acordo do autor",
  },
  join: {
    title: "Crie uma conta grátis", line: "Salve jogos para depois e siga os autores de que você gosta.", button: "Criar conta grátis", signIn: "Entrar",
  },
  back: "Voltar ao feed",
  closing: "Ruken, 2026. Os SMS vêm só do Ruken. Nunca pedimos seu código.",

  // Home. Every line here is held to the spec's list of what is true today (2026-12-22-public-pages-design.md, part 7).
  home: {
    title: "Ruken - O console do dia a dia",
    description: "Jogos rápidos e divertidos no navegador, e uma pessoa joga cada um antes de ele sair.",
    headline: "Jogos rápidos e divertidos.", anywhere: "Jogue em qualquer lugar.",
    played: "Uma pessoa joga cada jogo antes de ele sair.", none: "Sem porcaria. Sem anúncios. Nada para baixar.",
    choose: "Como escolhemos", watch: "Ver o feed",
    today: "Escolhido para hoje", pick: "Nossa escolha", by: (maker: string) => `de ${maker}`, play: "Jogar",
    terms: "Entre para jogar. Grátis no beta público; a partir do lançamento, US$ 9,99 por mês.",
    clip: (game: string) => `Um clipe de alguém jogando ${game}`, playClip: "Ver o clipe",
    whyTitle: "Por que escolhemos", whyBy: "Uma pessoa do Ruken",
    // One text for each game's short name, in the owner's own words. With none, Home leaves the note out.
    why: {} as Readonly<Record<string, string>>,
    good: "Preferimos mostrar um jogo bom a cem ruins.",
    check: {
      person: "Uma pessoa joga cada jogo que entra. Nenhum jogo sai sem isso.",
      ai: "Nossa IA olha primeiro e recusa só os casos óbvios, como um jogo que não abre ou que tem anúncios. Uma pessoa joga todo o resto.",
    },
    send: "Enviar seu jogo",
    soon: {
      title: "Em breve, do Ruken", mark: "Em breve",
      line: "Estamos fazendo oito jogos nossos. Quando saírem, serão grátis para sempre, sem precisar entrar.",
    },
    own: {
      "dust-bunny": "Um aspirador minúsculo, 30 segundos e uma casa cheia de poeira.",
      "night-market": "Combine petiscos e atenda a fila antes que ela vá embora.",
      "who-lives-where": "Leia as pistas e ponha cada um na casa certa. Um por dia.",
      "rooftop-golf": "Dê tacadas pelos telhados da cidade. Um buraco novo todo dia.",
      "one-more-lap": "Segure para derrapar, solte para endireitar, bata sua melhor volta.",
      "still-water": "Lance a linha, espere a fisgada e encha um livro de peixes esquisitos.",
      lamplighter: "Só não pare. Sua lanterna enfrenta o escuro.",
      "soup-of-the-day": "Jogue cartas na panela e conquiste clientes exigentes.",
    },
    cost: {
      title: "Quanto custa",
      parts: [
        { when: "Agora, no beta público", price: "Grátis", line: "Todos os jogos, com uma conta grátis." },
        { when: "A partir do lançamento", price: "US$ 9,99 por mês", line: "Abre todos os jogos de outros autores. Nada será cobrado, a menos que você adicione uma forma de pagamento." },
        { when: "Sempre", price: "Grátis, sem entrar", line: "Os jogos que o Ruken faz, quando saírem. Nunca precisam de conta nem de assinatura." },
      ],
    },
    apps: { title: "Baixe os apps", line: "O Ruken funciona no navegador. Também tem um app, se você preferir." },
    promises: {
      label: "O que prometemos",
      list: [
        { title: "Sem porcaria", line: "Uma pessoa joga cada jogo antes de ele sair." },
        { title: "Sem anúncios", line: "Nem antes de um jogo, nem durante." },
        { title: "Nada para baixar", line: "Jogue no celular, no tablet ou no computador." },
        { title: "Tem um controle?", line: "Todos os jogos funcionam com um." },
      ],
    },
  },
} satisfies PublicWordsShape;
