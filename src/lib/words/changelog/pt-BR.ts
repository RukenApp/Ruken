import type { ChangelogWordsShape } from "./shape.ts";

export const words = {
  title: "Registro de mudanças",
  intro: "O que há de novo no Ruken, do mais recente ao mais antigo.",
  newsletter: "A newsletter do Ruken no Substack",
  kinds: { new: "Novo", changed: "Mudança", fixed: "Corrigido" },
  ways: { contact: "Escreva para nós", studio: "Ler o guia do autor", rules: "Ler as regras da casa" },
  changes: {
    wishlist: {
      title: "Coloque um jogo na lista de desejos antes do lançamento",
      line: "Toque em Lista de desejos em um jogo que ainda não saiu, e avisamos quando ele sair.",
    },
    early: {
      title: "Jogue antes de todo mundo",
      line: "Alguns autores deixam testar o jogo antes do lançamento. Peça na página do jogo, e avisamos se escolherem você.",
    },
    release: {
      title: "Escolha o dia em que seu jogo sai",
      line: "Os autores podem escolher o dia do lançamento. Depois que aprovamos o jogo, ele sai sozinho nesse dia.",
    },
    useas: {
      title: "Use o Ruken como seu estúdio",
      line: "Siga, curta e salve como seu estúdio, e leia a caixa de entrada dele. Podem fazer isso os admins e quem pode editar.",
    },
    gamepads: {
      title: "Saiba quando um jogo precisa de controle",
      line: "A página do jogo avisa antes de você apertar Jogar. O jogo começa sozinho assim que o seu é conectado.",
    },
    loading: {
      title: "Jogos grandes têm tempo para carregar",
      line: "Quando um jogo grande ainda está carregando, agora avisamos, e o Ruken espera por ele.",
    },
    typing: {
      title: "A busca perdoa erros de digitação",
      line: "Mesmo que você erre uma ou duas letras, a busca encontra o jogo.",
    },
    search: {
      title: "Jogos na busca antes de você digitar",
      line: "Continue um jogo que você já jogou, veja os novos ou escolha um tipo de jogo.",
    },
    followed: {
      title: "Um e-mail quando um autor que você segue tem um jogo novo",
      line: "Você pode desativar esses e-mails em Ajustes.",
    },
    preview: {
      title: "Veja sua página antes de salvar",
      line: "Ela mostra suas cores enquanto você escolhe e, se você é autor, seu banner também.",
    },
    taps: {
      title: "Toque duas vezes em um clipe para curtir",
      line: "Em um celular ou tablet, bastam dois toques rápidos.",
    },
    signins: {
      title: "Um e-mail sobre novos acessos",
      line: "Se alguém entrar na sua conta em outro tipo de aparelho ou em outro país, mandamos um e-mail. Nele você pode escolher uma senha nova.",
    },
    rules: {
      title: "As regras da casa",
      line: "Leia o que é permitido no Ruken e o que acontece se você quebrar uma regra.",
    },
    terms: { title: "Novos Termos e nova Privacidade", line: "Você pode ler os dois nos oito idiomas." },
    contact: {
      title: "Nova página de contato",
      line: "Faça uma pergunta ou conte um problema. Você não precisa de uma conta.",
    },
    adults: {
      title: "Por enquanto, o Ruken é para maiores de 18",
      line: "Você precisa ter 18 anos ou mais para criar uma conta. Se você é mais jovem e já tem uma, ela fica bloqueada até você fazer 18. Nada do que está nela é apagado.",
    },
    command: {
      title: "Use o Ruken por um terminal",
      line: "Busque, salve jogos e cuide dos seus digitando. Comece com npx @ruken/cli.",
    },
    iphone: {
      title: "Os clipes continuam na tela no iPhone",
      line: "O feed não fica mais preto quando você sai dele. Quando você volta, o clipe segue de onde estava.",
    },
    japan: { title: "O cadastro está aberto no Japão", line: "Você precisa de um e-mail e de ter 18 anos ou mais." },
    beta: {
      title: "O beta privado está aberto",
      line: "Entre com um convite, ou entre na lista de espera e avisamos por e-mail quando for a sua vez. Qualquer pessoa pode dar uma olhada.",
    },
    animations: {
      title: "As páginas se movem e os botões respondem",
      line: "Pequenas animações mostram para onde você vai. Você pode desligá-las em Ajustes.",
    },
    languages: {
      title: "O Ruken fala oito idiomas",
      line: "Leia o Ruken em inglês, espanhol, português do Brasil, japonês, coreano, chinês simplificado, francês ou russo.",
    },
    editions: {
      title: "Jogos com mais de uma versão",
      line: "Os autores podem oferecer mais de uma versão de um jogo. Você escolhe uma ao apertar Jogar.",
    },
    teams: {
      title: "Faça jogos em equipe",
      line: "Crie um estúdio, convide pessoas e escolha o que cada uma pode fazer.",
    },
    zip: {
      title: "Envie seu jogo como .zip",
      line: "Os arquivos de um jogo podem vir do seu computador, além do GitHub. Você também pode voltar a uma versão anterior.",
    },
    trylink: {
      title: "Experimente seu jogo por um link",
      line: "Receba um link que abre seu jogo em qualquer celular ou computador antes de enviá-lo. Ele funciona por 7 dias.",
    },
    numbers: {
      title: "Mais números para os autores",
      line: "Veja o que traz jogadores para o seu jogo e como cada clipe está indo.",
    },
    oceania: {
      title: "O cadastro está aberto na Austrália e na Nova Zelândia",
      line: "Você precisa de um e-mail e de ter 18 anos ou mais.",
    },
    email: {
      title: "Entre com um e-mail",
      line: "Você não precisa mais de um número de telefone para entrar no Ruken.",
    },
    faster: {
      title: "Páginas mais rápidas",
      line: "O Ruken agora roda perto do banco de dados, então as páginas abrem mais cedo.",
    },
    page: {
      title: "Sua própria página",
      line: "Todo mundo no Ruken tem uma página com o nome e uma frase sobre si. Você pode tirar a sua do ar quando quiser.",
    },
    open: {
      title: "O Ruken abriu",
      line: "Jogos rápidos e divertidos no navegador, e uma pessoa joga cada um antes de ele sair. O primeiro é Floor Fifty.",
    },
    studio: {
      title: "Envie seu jogo pelo Estúdio",
      line: "Adicione seu jogo passo a passo, experimente e envie para análise.",
    },
  },
} satisfies ChangelogWordsShape;
