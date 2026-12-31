import type { SentBackWords } from "./shape.ts";

export const words = {
  game: {
    name: {
      rude: "Não podemos mostrar este nome no Ruken. Ele é grosseiro. Escolha outro.",
      not_this_game: "Este nome é de outro jogo. Escolha um só seu.",
    },
    one_line: {
      rude: "Não podemos mostrar esta frase no Ruken. Ela é grosseira. Escreva outra.",
      not_this_game: (name: string) => `Esta frase não é sobre seu jogo. Diga o que é ${name}.`,
    },
    files: {
      wont_start: "Seu jogo não abriu para nós. Corrija no GitHub e envie de novo.",
      breaks: "Seu jogo parou de funcionar enquanto jogávamos. Corrija no GitHub e envie de novo.",
      past_limit: "Seu jogo tem coisa demais para o Ruken. Tire alguns arquivos no GitHub e envie de novo.",
      pornography: "O Ruken não aceita pornografia.",
      gambling: "Jogos de azar não são permitidos no Ruken.",
      ads: "Os jogos no Ruken não podem ter anúncios. Tire-os no GitHub e envie de novo.",
      not_good_enough: (name: string) =>
        `${name} funciona, mas ainda não é bom o bastante para o Ruken. Mude isto primeiro:`,
      someone_elses: (name: string) =>
        `${name} usa o trabalho de outra pessoa. Tire isso ou consiga permissão e depois envie de novo. Foi isto que vimos:`,
    },
    plays_on: {
      needs_keyboard: (name: string) =>
        `${name} precisa de teclado. Adicione controles de toque ou tire o toque da lista de como se joga.`,
    },
    upright_video: {
      sideways: "Está de lado. Vire para a posição certa.",
      not_this_game: (name: string) => `Mostra outro jogo. Adicione um vídeo de ${name}.`,
      too_dark: "Está escuro demais para ver. Grave de novo, mais claro.",
    },
    age_rating: {
      wrong_age: (name: string) => `Achamos que ${name} é para jogadores mais velhos. Escolha de novo.`,
    },
    other_websites: {
      not_listed: "Seu jogo usa um site que não está na sua lista. Adicione-o.",
    },
    about: {
      rude: "Não podemos mostrar isto no Ruken. É grosseiro. Escreva de novo.",
      not_this_game: (name: string) => `O que você escreveu não é sobre seu jogo. Diga o que é ${name}.`,
      ads: (name: string) => `Tire os links e os anúncios do que você escreveu sobre ${name}.`,
    },
    kind: {
      wrong_kind: (name: string) => `Para nós, ${name} não parece esse tipo de jogo. Escolha o que combina melhor.`,
      wrong_tags: (name: string) => `Parte do que você escolheu não combina com ${name}. Escolha só o que combina.`,
    },
    facts: {
      languages: (name: string) =>
        `Não encontramos em ${name} todos os idiomas que você escolheu. Escolha só os que o jogo tem.`,
      players: (name: string) => `${name} não se joga do jeito que você disse. Escolha como é de verdade.`,
      flashing_lights: (name: string) => `${name} tem luzes piscantes. Diga isso, para os jogadores saberem.`,
      wrong_facts: (name: string) => `Algo que você escolheu não é verdade sobre ${name}. Escolha só o que é.`,
    },
    pictures: {
      not_this_game: (name: string) =>
        `Suas imagens precisam mostrar alguém jogando ${name}. Adicione imagens do próprio jogo.`,
      not_allowed: "Algo nas suas imagens não é permitido no Ruken. Tire essa imagem e adicione outra.",
    },
    release: {
      wrong_day: (name: string) => `Escolha o dia em que ${name} sai.`,
    },
    updates: {
      not_this_game: (name: string) => `Escreva sobre as novidades de ${name}.`,
    },
    page_look: {
      not_allowed: "Não podemos mostrar este banner no Ruken. Escolha outro.",
    },
  },
  listing: {
    extra: {
      rude: "Não podemos mostrar isto no Ruken. É grosseiro. Mude isso.",
      not_this_game: (name: string) => `Isto não é sobre ${name}. Diga o que é no seu jogo.`,
      stays_locked: "Experimentamos, e continuou bloqueado. Corrija seu jogo e envie de novo.",
      never_locked: "Os jogadores podem usar isto sem comprar. Bloqueie no seu jogo e envie de novo.",
      not_as_said: "O que os jogadores recebem não é o que você escreveu. Mude o texto ou seu jogo.",
      wrong_picture: "A imagem não mostra o que os jogadores recebem. Escolha outra.",
    },
    achievement: {
      never_comes: "Nós fizemos, e seu jogo não nos avisou. Confira o código no seu jogo e envie de novo.",
      cant_be_earned: "Não conseguimos ganhar esta. Garanta que os jogadores consigam e envie de novo.",
      not_how: "Seu texto não diz como ganhá-la. Diga o que um jogador precisa fazer.",
    },
    language: {
      says_other: "Parte do texto não diz o mesmo que seu inglês. Leia cada frase de novo e corrija.",
      hard_to_read:
        "Parte do texto é difícil de ler. Peça a alguém que fala o idioma para ler com você e envie de novo.",
      other_language: "Parte do texto está em outro idioma. Escreva todas as frases no que você adicionou.",
    },
    edition: {
      wont_play: "Não conseguimos jogar esta versão. Corrija os arquivos dela e envie de novo.",
      other_game: (name: string) =>
        `Isto não é ${name}. Uma versão é o mesmo jogo feito de outro jeito. Adicione outro jogo separadamente.`,
      wrong_age: "Esta versão tem coisas que você não nos contou. Responda de novo o que tem nela.",
    },
  },
} satisfies SentBackWords;
