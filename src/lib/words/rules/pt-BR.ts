import type { RulesWords } from "./shape.ts";

export const words = {
  locale: "pt-BR",
  title: "Regras da casa",
  description: "O que pode no Ruken, o que não pode e o que acontece depois.",
  held: "Ler as regras da casa",
  how: "Como denunciar algo",
  short: [
    "Trate bem as pessoas e proteja as crianças.",
    "Compartilhe só o que é seu e não finja ser outra pessoa.",
    "Se você quebrar uma regra, podemos tirar o que publicou do ar, pausar sua conta ou encerrá-la.",
  ],
  parts: {
    kind: {
      title: "Trate bem as pessoas",
      text: "Fale do jogo, não da pessoa. Nada de insultos, ódio ou ameaças. Não persiga ninguém nem diga a alguém para se machucar.",
    },
    kids: {
      title: "Proteja as crianças",
      text: "Nunca publique nada que possa fazer mal a uma criança. Encerramos a conta e denunciamos, como a lei pede.",
    },
    sexual: {
      title: "Nada sexual",
      text: "Nada de nudez nem conteúdo sexual em nomes, páginas, imagens, clipes ou avaliações. Um jogo para adultos avisa na página e confere a idade antes.",
    },
    secret: {
      title: "O que é privado fica privado",
      text: "Não compartilhe endereço, telefone, mensagens ou imagens privadas de ninguém. Isso vale também para imagens inventadas de pessoas reais.",
    },
    yours: {
      title: "Compartilhe o que é seu",
      text: "Publique só jogos, imagens e textos que você fez ou tem direito de usar.",
    },
    real: { title: "Seja quem você diz ser", text: "Não finja ser outra pessoa, outro autor ou o Ruken." },
    scams: {
      title: "Sem golpes, sem spam",
      text: "Nada de golpes, links perigosos ou pedidos de senha. Não publique a mesma coisa várias vezes.",
    },
    fair: {
      title: "Jogue limpo",
      text: "Nada de partidas ou avaliações falsas, e não dê nada em troca de uma boa avaliação. Não invada o Ruken nem a conta de ninguém.",
    },
    honest: {
      title: "Denuncie com honestidade",
      text: "Denuncie o que quebra estas regras, não o que você só não gostou.",
    },
    after: {
      title: "O que acontece se você quebrar uma",
      text: "Podemos tirar do ar o que você publicou. Na primeira vez, você recebe um aviso. Na segunda, sua conta fica pausada por 7 dias, e na terceira, por 30. Depois disso, ela pode ser encerrada para sempre. Cada uma deixa de contar depois de um ano. Por ameaças, fraude ou mal a uma criança, podemos encerrar uma conta na hora.",
    },
    again: {
      title: "Se erramos",
      text: "Contamos na sua caixa de entrada o que decidimos. Lá, toque em Pedir nova análise, uma vez para cada decisão.",
    },
    seen: {
      title: "Se você vir algo",
      text: "Denuncie o jogo ou a página. Nunca contamos a ninguém quem fez uma denúncia.",
    },
  },
} satisfies RulesWords;
