import type { ContactWordsShape } from "./shape.ts";

export const words = {
  locale: "pt-BR",
  title: "Fale com o Ruken",
  description:
    "Escreva para o Ruken, com ou sem conta: uma imagem íntima, uma cópia, seus dados, segurança ou qualquer outra coisa.",
  headline: "Fale com o Ruken",
  intro: "Escolha o assunto. Você não precisa de uma conta, e uma pessoa do Ruken lê cada mensagem.",
  email: "Ou mande um e-mail para:",
  danger: "Se alguém está em perigo agora, ligue primeiro para o número de emergência da sua região.",
  member: { title: "Tem uma conta?", line: "A resposta chega na sua caixa de entrada.", button: "Pergunte ao Ruken" },
  kinds: {
    "private-picture": {
      row: "Uma imagem íntima minha",
      line: "Uma foto ou um vídeo com nudez ou sexual, publicado sem permissão. Real ou feito com IA.",
      title: "Peça para tirar uma imagem íntima do ar",
      lines: [
        "Conte para a gente se há no Ruken uma foto ou um vídeo com nudez ou sexual sem a permissão da pessoa. Pode ser real ou feito com IA.",
        "Se o pedido for verdadeiro, tiramos do ar em até 48 horas, junto com as cópias que conseguirmos encontrar.",
        "Não mande a imagem. Diga onde ela está.",
      ],
      young:
        "A pessoa na imagem tem menos de 18 anos? Diga isso na mensagem. O Take It Down, um serviço gratuito, ajuda a tirar imagens assim de outros sites também.",
      youngLink: "Ir para o Take It Down",
    },
    copying: {
      row: "Copiaram minha obra",
      line: "Um jogo, arte, música ou texto seu, no Ruken sem a sua permissão.",
      title: "Avise sobre uma obra copiada",
      lines: [
        "Isto é para quem é dono da obra, ou para alguém que essa pessoa deixou agir em seu nome. É um aviso legal, então pedimos o que a lei pede.",
        "Podemos mostrar o aviso à pessoa que publicou a obra.",
      ],
      read: "O que fazemos com obras copiadas",
    },
    "put-back": {
      row: "Tiraram o meu do ar por engano",
      line: "Tiramos algo seu do ar por ser cópia, e não era.",
      title: "Peça para colocarmos de volta",
      lines: [
        "Isto é para algo que tiramos do ar porque alguém disse que era cópia. É uma resposta legal ao aviso, então a enviamos a essa pessoa, com seu nome e endereço.",
        "Se ela não for à Justiça, colocamos de volta de 10 a 14 dias úteis depois de receber isto.",
      ],
      read: "O que fazemos com obras copiadas",
    },
    privacy: {
      row: "Meus dados",
      line: "Ver, corrigir ou apagar o que o Ruken guarda sobre você.",
      title: "Pergunte sobre seus dados",
      lines: [
        "Pergunte o que guardamos sobre você, receba uma cópia, ou peça para corrigir ou apagar. Diga qual dessas coisas você quer.",
        "Se você tem uma conta, escreva o e-mail dela abaixo. Mandamos um código para lá e você manda de volta. Assim sabemos que é você.",
        "Não enviamos, mudamos nem apagamos nada até saber que a conta é sua.",
      ],
      read: "Leia o que guardamos",
    },
    police: {
      row: "Polícia, tribunais e advogados",
      line: "Um pedido legal ou uma carta legal.",
      title: "Pedidos legais",
      lines: [
        "Diga quem você é, onde trabalha, o que pede e com base em qual lei. Vamos dizer para onde mandar os papéis.",
        "Se há uma vida em perigo, diga isso primeiro.",
      ],
      read: "Leia o que guardamos",
    },
    access: {
      row: "É difícil para mim usar o Ruken",
      line: "Com um leitor de tela, um teclado, sua visão, sua audição ou suas mãos.",
      title: "Conte o que é difícil de usar",
      lines: ["Conte o que você queria fazer, o que atrapalhou e o que você usa, como um leitor de tela."],
      read: "Usar o Ruken com deficiência",
    },
    security: {
      row: "Um problema de segurança",
      line: "Um jeito de chegar à conta ou aos dados de alguém.",
      title: "Avise sobre um problema de segurança",
      lines: [
        "Conte o que você encontrou e como ver acontecer.",
        "Use a sua própria conta. Não olhe, mude nem guarde dados de outras pessoas. Não deixe o Ruken lento nem mande uma enxurrada de solicitações, e não tente enganar ninguém. Dê tempo para corrigirmos antes de contar a mais alguém. Isto vale para ruken.io, os apps, a ferramenta de linha de comando, o kit para jogos e o código público do Ruken, mas não para os jogos que outras pessoas fizeram.",
        "Se você procurar problemas de segurança de boa-fé e seguir as regras desta página, não vamos tomar medidas legais contra você nem pedir que a polícia faça isso. Você tem a nossa permissão para procurar desse jeito, e isso não viola os nossos Termos. Se quebrar uma regra sem querer, pare e avise a gente, e a promessa continua valendo. Não podemos prometer isso por mais ninguém, como o autor de um jogo ou uma empresa que usamos.",
      ],
    },
    other: {
      row: "Outra coisa",
      line: "Imprensa, parcerias ou qualquer coisa que não esteja aqui.",
      title: "Escreva para o Ruken",
      lines: ["Conte com as suas palavras."],
    },
  },
  back: "Todos os jeitos de escrever para nós",
  fields: {
    work: "O que é seu?",
    where: "Em que parte do Ruken está?",
    words: "Sua mensagem",
    name: "Seu nome completo",
    email: "Seu e-mail",
    address: "Seu endereço",
    phone: "Seu telefone",
  },
  hints: {
    work: "Diga o que é, com um link se houver.",
    where: "O endereço da página, como ruken.io/g/… ou ruken.io/@…, e o que procurar nela.",
    words: "Qualquer coisa que nos ajude.",
    signs: "Digitar seu nome vale como assinatura.",
    email: "Respondemos por aqui.",
  },
  more: "Mais alguma coisa que devemos saber?",
  page: "Qual página era?",
  wrong: "Qual foi o engano?",
  swear: "Marque cada coisa que for verdade",
  swears: {
    about_me: "Eu sou a pessoa na imagem, ou essa pessoa me deixa pedir em seu nome.",
    no_yes: "Acredito de boa-fé que foi publicado sem a permissão dessa pessoa.",
    not_allowed: "Acredito de boa-fé que nem o dono, nem quem o representa, nem a lei permitem este uso da obra.",
    truth: "Este aviso está correto e, sob pena de perjúrio, a obra é minha ou posso agir em nome do dono.",
    mistake:
      "Sob pena de perjúrio, acredito de boa-fé que foi tirado do ar por engano ou porque foi confundido com outra coisa.",
    court:
      "Aceito o tribunal federal do lugar onde moro, ou qualquer tribunal onde o Ruken possa ser encontrado se eu moro fora dos Estados Unidos, e vou receber os papéis legais da pessoa que mandou o aviso ou de quem age por ela.",
  },
  keeps: "Usamos o que você manda só para resolver o assunto.",
  keepsLink: "Leia o que guardamos",
  send: "Enviar",
  missing: {
    empty: "Isto está vazio.",
    email: "Isto não parece um e-mail.",
    tick: "Marque se for verdade. Precisamos disso.",
  },
  failed: "Não foi enviado. Tente de novo.",
  limited: "Muita coisa foi enviada daqui hoje. Tente de novo mais tarde.",
  done: {
    title: "Recebemos",
    number: (number: string) => `Seu número é ${number}.`,
    picture:
      "Uma pessoa do Ruken analisa e, se for verdadeiro, a imagem sai do ar em até 48 horas. Vamos avisar por e-mail.",
    line: "Uma pessoa do Ruken lê e responde por e-mail.",
    go: "Ver o feed",
  },
  mail: {
    subject: "O Ruken recebeu sua mensagem",
    came: (number: string) => `Recebemos sua mensagem. O número dela é ${number}.`,
    picture:
      "Uma pessoa analisa e, se a imagem íntima for real, ela sai do ar em até 48 horas. Vamos avisar por e-mail quando terminarmos.",
    soon: "Uma pessoa do Ruken lê e responde por aqui. Se você não escreveu para nós, não precisa fazer nada.",
    answer: "O Ruken respondeu à sua mensagem",
    asks: "O Ruken tem uma pergunta sobre a sua mensagem",
    back: (number: string) => `Para responder, escreva para nós em ruken.io/contact e diga o seu número, ${number}.`,
    about: (number: string) => `Isto é sobre a sua mensagem ${number}.`,
  },
  copyright: {
    title: "Obras copiadas",
    description: "Como avisar o Ruken que copiaram sua obra, e o que acontece depois.",
    headline: "Obras copiadas",
    intro:
      "O que está no Ruken deve ser de quem colocou ali. Se algo seu está aqui sem a sua permissão, nós tiramos do ar.",
    parts: [
      {
        title: "Se é seu",
        text: "Mande um aviso. Ele diz o que é seu, em que parte do Ruken está e como falar com você, e leva a sua assinatura. Quando tem tudo isso, tiramos do ar rapidamente e avisamos quem publicou.",
      },
      {
        title: "Se tiramos o seu por engano",
        text: "Mande uma resposta. Nós a passamos a quem mandou o aviso. Se essa pessoa não for à Justiça, colocamos de volta de 10 a 14 dias úteis depois de receber a sua resposta.",
      },
      {
        title: "Se alguém continua copiando",
        text: "Fechamos as contas de quem continua publicando o que não é seu. Primeiro vem um aviso, depois uma pausa de 7 dias, depois de 30 dias, e então a conta é fechada para sempre. Se for muito grave, fechamos na hora.",
      },
      {
        title: "Diga a verdade",
        text: "Nos Estados Unidos, quem manda de propósito um aviso falso ou uma resposta falsa pode ter que pagar pelo dano que causar.",
      },
    ],
    tell: "Avise sobre uma obra copiada",
    back: "Peça para colocarmos de volta",
  },
  access: {
    title: "Usar o Ruken com deficiência",
    description:
      "O que funciona no Ruken com um leitor de tela, um teclado ou um controle, e o que ainda não funciona.",
    headline: "Usar o Ruken com deficiência",
    intro:
      "O Ruken deve funcionar para todo mundo. Nós o fazemos seguindo as regras comuns da web para isso, WCAG 2.2 AA, e uma máquina confere cada tela com elas.",
    works: {
      title: "O que funciona",
      lines: [
        "Todos os botões funcionam com teclado ou controle, e dá para ver em qual você está.",
        "As páginas dizem a um leitor de tela o que são.",
        "Dá para aumentar as letras no seu navegador.",
        "Você pode desligar as animações nas Configurações. Elas ficam desligadas sozinhas se o seu aparelho pede menos movimento.",
      ],
    },
    not: {
      title: "O que ainda não funciona",
      lines: [
        "Os clipes não têm legendas.",
        "Os autores fazem os jogos, então alguns não podem ser jogados com um leitor de tela ou com uma só mão.",
        "Pessoas que usam um leitor de tela todos os dias ainda não testaram o Ruken inteiro.",
      ],
    },
    tell: "Conte o que é difícil de usar",
  },
} satisfies ContactWordsShape;
