import type { AppsWordsShape } from "./shape.ts";

// Get the apps, while the apps come from Ruken alone and no store. The names of buttons are the device's own, in its own language.
export const words = {
  title: "Baixe os apps - Ruken",
  description: "Tenha o Ruken no computador ou no celular Android, ou coloque na Tela de Início do iPhone.",
  headline: "Baixe os apps",
  intro: "O Ruken em uma janela só dele, sem o navegador em volta. Os jogos e a sua conta são os mesmos.",
  download: "Baixar",
  size: (megabytes: number, version: string) => `Versão ${version}, ${megabytes} MB`,
  after: "O que fazer depois",
  other: "Para outro aparelho",
  inApp: { title: "Você já está no app.", line: "Abra ruken.io no navegador para baixar em outro aparelho." },
  notYet: "Este ainda não está pronto. O Ruken funciona no navegador, e lá não falta nada.",
  play: "Ver o feed",
  why: "Por que meu aparelho me avisa?",
  whyLine:
    "Macs e PCs procuram um certificado que custa dinheiro, e nós ainda não compramos um. O Android avisa sobre qualquer app que não vem de uma loja. Baixe os apps do Ruken só aqui, em ruken.io.",
  update: "Como consigo uma versão nova?",
  updateLine:
    "O app mostra o que está em ruken.io, então quase todas as mudanças chegam sozinhas. Quando o próprio app mudar, baixe aqui de novo.",
  systems: {
    mac: {
      name: "Mac",
      own: "Ruken para este Mac",
      about: "Para qualquer Mac",
      steps: [
        { title: "Abra o arquivo", detail: "Arraste o Ruken para Aplicativos e abra de lá." },
        { title: "O Mac diz que não consegue verificar o Ruken", detail: "Feche o aviso. Não mova para o Lixo." },
        {
          title: "Abra Ajustes do Sistema e depois Privacidade e Segurança",
          detail:
            "Desça até Segurança e clique em Abrir Mesmo Assim. O botão fica lá por cerca de uma hora depois da sua tentativa.",
        },
        {
          title: "O Mac pergunta mais uma vez",
          detail:
            "Diga que sim e digite a senha do Mac se ele pedir. Depois disso, o Ruken abre como qualquer outro app.",
        },
      ],
    },
    windows: {
      name: "Windows",
      own: "Ruken para este PC",
      about: "Para Windows 10 e 11",
      steps: [
        {
          title: "Abra o arquivo",
          detail:
            "O Windows pode dizer que protegeu o seu PC. Clique em Mais informações e depois em Executar assim mesmo.",
        },
        { title: "Siga os passos", detail: "No fim, o Ruken fica no menu Iniciar." },
        {
          title: "Não aparece Executar assim mesmo?",
          detail:
            "Então o Controle Inteligente de Aplicativos está ligado, e ele bloqueia apps novos como o nosso. Deixe ligado e use o Ruken no navegador.",
        },
      ],
    },
    linux: {
      name: "Linux",
      own: "Ruken para Linux",
      about: "Para Ubuntu 24.04, Debian 13 e versões mais novas, em computadores Intel ou AMD",
      steps: [
        { title: "Abra o arquivo", detail: "A loja de apps do seu computador abre o arquivo. Clique em Instalar." },
        { title: "Abra o Ruken", detail: "Ele fica com os seus outros apps." },
      ],
    },
    android: {
      name: "Android",
      own: "Ruken para este celular",
      about: "Para Android 8 e versões mais novas",
      steps: [
        { title: "Abra o arquivo", detail: "O celular pode perguntar se você quer manter o arquivo. Diga que sim." },
        { title: "O celular pergunta se o navegador pode instalar apps", detail: "Ative a permissão e volte." },
        { title: "Toque em Instalar", detail: "O Ruken fica com os seus outros apps." },
        {
          title: "O celular bloqueou?",
          detail: "Alguns celulares Galaxy fazem isso. Deixe essa proteção ativada e use o Ruken no navegador.",
        },
      ],
    },
    iphone: {
      name: "iPhone e iPad",
      own: "Ruken para iPhone e iPad",
      about: "Ainda não há um app para baixar, mas o Ruken pode ficar na sua Tela de Início como se fosse um.",
      steps: [
        { title: "Abra ruken.io no Safari", detail: "Toque em Compartilhar. Se não aparecer, toque antes no botão …" },
        {
          title: "Toque em Adicionar à Tela de Início",
          detail: "Fica mais abaixo na lista. Depois toque em Adicionar.",
        },
        { title: "Abra o Ruken pela Tela de Início", detail: "Talvez você precise entrar de novo por lá." },
      ],
    },
  },
} satisfies AppsWordsShape;
