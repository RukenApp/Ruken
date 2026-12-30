import { agoIn } from "../relative-time.ts";
import type { HelperWords } from "./shape.ts";

export const words = {
  locale: "pt-BR",
  ago: agoIn("pt-BR", "agora mesmo"),
  page: {
    title: "Assistentes de IA e chaves",
    line: "Tudo o que você pode fazer aqui, seu assistente de IA também pode: adicionar um jogo, responder às perguntas, enviá-lo, ler seus números.",
    back: "Seu estúdio",
    set: {
      signIn: "npx @ruken/cli sign-in",
      mcp: "npx @ruken/cli mcp",
      copy: "Copiar",
      title: "Configure seu assistente de IA",
      one: "1. Digite isto uma vez no computador onde está seu assistente de IA. Você aperta Sim no Ruken e escolhe o que ele pode fazer:",
      two: "2. Cole isto onde seu assistente de IA adiciona ferramentas:",
      three: '3. Diga o que você quer, como "Envie a versão mais nova de Moss Runner e publique as novidades."',
    },
    keys: "Chaves",
    keysLine: (maker: string) =>
      `Uma chave deixa um assistente ou um script agir por ${maker}, e não faz mais do que você pode fazer ali. Só você pode ver ou remover suas chaves, e o Histórico diz qual delas fez cada mudança.`,
    own: "seus próprios jogos",
    none: "Nenhuma chave ainda.",
    make: "Criar uma chave",
    remove: "Remover",
    removeOf: (name: string) => `Remover a chave ${name}`,
    copy: "Copiar a chave",
    made: "Chave criada. Copie agora: só mostramos uma vez.",
    fresh: "nova",
    used: (ago: string) => `usada ${ago}`,
    unused: (ago: string) => `criada ${ago}, ainda não usada`,
    stopped: "sem uso por 90 dias, então parou de funcionar",
    script: "Equipe grande? Os mesmos comandos funcionam nos seus scripts. Coloque uma chave em RUKEN_KEY.",
    computers: "Os computadores que você deixou fazer tudo estão em Ajustes.",
    see: "Seus computadores",
  },
  /** What a key can do. The three are the roles of a team. */
  role: { owner: "Admin", edit: "Pode editar", numbers: "Pode ver números" },
  roleLine: {
    owner: "Tudo ali, incluindo preços, envio de jogos e a equipe.",
    edit: "Páginas dos jogos, clipes, atualizações, conquistas e conversas. Em um estúdio, pede a um admin antes que algo vá para análise.",
    numbers: "Só números e avaliações. Não pode mudar nada.",
  },
  editOwn:
    "Páginas dos jogos, clipes, atualizações, conquistas e conversas. É você quem envia para análise o que ela mudou.",
  ownerOwn: "Tudo ali, incluindo preços e envio de jogos.",
  make: {
    title: "Criar uma chave",
    name: "Para que ela serve?",
    example: "Exemplo: Computador de build",
    can: "O que ela pode fazer",
    go: "Criar a chave",
    busy: "Criando",
  },
  remove: {
    ask: (name: string) => `Remover ${name}?`,
    line: "O que usa esta chave para de funcionar na hora. Você pode criar uma chave nova quando quiser.",
    yes: "Remover",
    keep: "Manter",
    busy: "Removendo",
    done: "Chave removida",
  },
  github: {
    title: "Enviar versões novas pelo GitHub",
    on: "Quando você coloca arquivos novos no GitHub para um jogo no ar, nós os enviamos para análise em cerca de uma hora. Nada é enviado enquanto outra coisa nesse jogo espera por você.",
    agree:
      "Nada é enviado agora, porque nosso acordo para autores mudou. Envie um jogo por conta própria uma vez e aceite o acordo.",
    off: "Desligado. Os arquivos novos no GitHub esperam até você enviá-los em Versões.",
    by: (name: string) => `Ligado por ${name}.`,
    only: "Um admin pode mudar isto.",
  },
  /** The page that lets a computer in, where someone picks what it may do. */
  let: {
    can: "O que ele pode fazer",
    all: "Tudo o que você pode fazer",
    allLine:
      "Como você: nos seus próprios jogos, em todos os estúdios de que você participa e como jogador. Ele pode ler sua caixa de entrada e sua biblioteca de jogos, e publicar em seu nome.",
    for: (maker: string) =>
      `As outras opções valem só para ${maker}. Você pode removê-lo quando quiser em Assistentes de IA e chaves.`,
    done: "Você pode fechar esta página e voltar ao terminal.",
    see: "Ver suas chaves",
  },
  wrong: {
    name: "Diga para que a chave serve.",
    long: "Use no máximo 60 caracteres.",
    many: "Muitas tentativas. Espere um tempo e tente de novo.",
    full: "Você tem 20 chaves. Remova uma primeiro.",
    gone: "Você não pode mais criar essa chave aqui.",
    signedOut: "Você saiu da conta. Entre de novo e tente mais uma vez.",
    failed: "Não salvou. Confira o Wi-Fi ou os dados móveis e tente de novo.",
  },
  cli: {
    no: "Esta chave não pode fazer isso. Ela vale para um autor, com uma função. Veja ruken.io/make/studio/keys.",
    none: "Nenhuma chave ainda.",
    role: "Escolha o que ela pode fazer: --role edit ou --role numbers. Só o site cria uma chave que pode fazer tudo.",
    noKey: "Você não tem uma chave com esse nome. Veja as suas com: ruken keys",
    two: "Você tem mais de uma chave com esse nome. Remova-a em ruken.io/make/studio/keys.",
  },
} satisfies HelperWords;
