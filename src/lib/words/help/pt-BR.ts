import { words as maker } from "../maker/pt-BR.ts";
import { words as joining } from "../joining/pt-BR.ts";
import type { HelpWordsShape } from "./shape.ts";

// Names of buttons and rooms here are the ones ../pt-BR.ts and ../maker/pt-BR.ts show. Menus of iPhone, Mac and Windows are as Brazil sees them.
const clips = [maker.studio.play, maker.media.clipsFull, maker.media.types, maker.media.videoSize, maker.media.rules];
const code = "O Ruken nunca pede seu código. Não passe esse código para ninguém.";
const signIn = { label: "Entrar", href: "/sign-in" };
const studio = { label: "Abrir o Estúdio", href: "/make" };
const settings = { label: "Abrir Ajustes", href: "/settings" };
const first = "O Ruken é onde as pessoas encontram jogos da web e jogam. Veja como colocar o seu lá.";
const record = "Jogue seu jogo enquanto o celular ou o computador grava.";

export const words = {
  locale: "pt-BR",
  privacy: "Leia o que guardamos sobre você",
  title: "Como podemos ajudar?",
  search: "Buscar na Ajuda",
  often: "O que mais perguntam",
  none: "Nada encontrado para isso",
  reset: "Voltar aos assuntos",
  more: "Mais sobre isto",
  topics: {
    "signing-in": "Entrar na conta",
    playing: "Jogar",
    buying: "Compras e assinatura",
    making: "Criar jogos",
    safety: "Sua segurança",
  },
  pay: "Ver como os autores recebem",
  home: "Ir para a Ajuda",
  missing: "Não encontramos essa resposta",
  moved: "Ela pode ter mudado de lugar. Busque na Ajuda ou escolha um assunto.",
  /** Only where the help chat is open. */
  ask: {
    title: "Ainda com dúvida?",
    line: "Pergunte ao Ruken. Nosso assistente responde primeiro, e uma pessoa assume se você precisar.",
    button: "Perguntar ao Ruken",
  },
  changed: (day: string) => "Última atualização: " + day,
  answers: {
    acode: {
      title: "Não recebi meu código",
      lines: [
        "Confira se o e-mail está certo.",
        "Se mandamos por e-mail, olhe no spam ou no lixo eletrônico.",
        "Toque em Enviar de novo.",
      ],
      note: code,
      action: signIn,
    },
    aforgot: {
      title: "Esqueci minha senha",
      lines: [
        "Em Entrar, toque em Esqueceu sua senha?",
        "Digite seu e-mail, e enviamos um código.",
        "Digite o código e escolha uma senha nova.",
      ],
      note: code,
      action: signIn,
    },
    atries: {
      title: "Apareceu “Muitas tentativas”",
      lines: ["Espere um pouco e tente de novo.", "Confira se o e-mail está certo antes de pedir um código."],
      note: "Isso protege sua conta de quem tenta adivinhar.",
      action: signIn,
    },
    anewnum: {
      title: "Tenho um número de celular novo",
      lines: [
        "Use um celular ou computador em que sua conta ainda esteja aberta.",
        "Abra Ajustes e depois Número de celular.",
        "Digite sua senha, depois seu número novo e o código que mandamos por SMS para ele.",
      ],
      note: "Também mandamos um SMS para seu número antigo, avisando que ele mudou.",
      action: settings,
    },
    anemail: {
      title: "Entrar com meu e-mail",
      lines: [
        "Abra Ajustes e depois E-mail.",
        "Digite sua senha, depois seu e-mail e o código que enviamos para ele.",
        "A partir daí, entre com seu e-mail.",
      ],
      note: "Criou a conta com um número de celular? Em Entrar, toque primeiro em Criei a conta com um número de celular. Depois adicione seu e-mail.",
      action: settings,
    },
    "account-paused": {
      title: "Minha conta está pausada",
      lines: [
        "Você não pode usar sua conta por enquanto. Abra o Ruken para ver por quê e o dia em que isso acaba.",
        "Ela abre de novo sozinha nesse dia. Você não precisa fazer nada.",
        "O que você fez continua onde está.",
        "Acha que erramos? Toque em Pedir nova análise.",
      ],
    },
    "get-into-ruken": {
      title: "Como entro no Ruken?",
      lines: [
        "O Ruken está em beta privado, então você precisa de um convite para criar uma conta.",
        "Toque em Entrar na lista de espera e deixe seus dados. Enviamos um convite quando chegar a sua vez.",
        "Recebeu um convite? Abra o link dele e crie sua conta ali.",
        "Enquanto espera, você pode ver os clipes do feed.",
      ],
      action: { href: "/sign-up", label: "Entrar na lista de espera" },
    },
    "report-something": {
      title: "Como denuncio algo?",
      lines: [
        "Um jogo: abra a página dele e toque em Denunciar este jogo. Enquanto joga, abra o menu e toque em Relatar um problema.",
        "Uma página: abra a página, toque em Mais e depois em Denunciar esta página.",
        "Escolha o que está errado e toque em Enviar denúncia.",
        "Nunca contamos a ninguém quem fez uma denúncia.",
        "Não tem conta? Você também pode escrever para nós pelo botão abaixo.",
      ],
      note: "Se alguém está em perigo agora, ligue primeiro para o número de emergência do seu país.",
      action: { href: "/contact", label: "Fale com o Ruken" },
    },
    "block-someone": {
      title: "Como bloqueio ou silencio alguém?",
      lines: [
        "Abra a página da pessoa e toque em Mais.",
        "Toque em Bloquear, ou em Silenciar se você só quer ver menos dela. A pessoa não é avisada.",
        "Para desfazer, abra Ajustes e depois Pessoas.",
      ],
    },
    "got-a-warning": {
      title: "Recebi um aviso",
      lines: [
        "Um aviso quer dizer que algo que você publicou quebrou as regras da casa. Nossa mensagem diz o quê e por quê.",
        "Nada está pausado ainda. Na próxima vez, sua conta fica pausada por 7 dias, e depois por 30. Em seguida, ela pode ser encerrada para sempre.",
        "Cada um deixa de contar depois de um ano.",
        "Acha que erramos? Toque em Pedir nova análise na mensagem. Você pode fazer isso uma vez.",
      ],
      action: { href: "/rules", label: "Ler as regras da casa" },
    },
    "delete-my-account": {
      title: "Como excluo minha conta?",
      lines: [
        "Abra Ajustes e toque em Excluir minha conta.",
        "Você tem 14 dias para mudar de ideia. Entre de novo antes disso para ficar com ela.",
        "Depois, sua conta some para sempre e não conseguimos trazê-la de volta.",
      ],
      action: settings,
    },
    astart: {
      title: "Um jogo não abre",
      lines: [
        "Confira o Wi-Fi ou os dados móveis.",
        "Toque em Tentar de novo.",
        "Se ele ainda não abrir, toque em Avisar o autor.",
      ],
      action: { href: "/feed", label: "Ir para o feed" },
    },
    "not-out-yet": {
      title: "Como jogo um jogo que ainda não saiu?",
      lines: [
        "A página dele diz quando ele sai. Toque em Lista de desejos, e avisamos quando ele sair.",
        "Alguns autores deixam testar o jogo antes. Se aparecer Pedir para testar, toque ali. Se escolherem você, avisamos, e você joga antes de todo mundo.",
        "Tudo o que você pôs na lista de desejos ou pediu para testar está na sua Biblioteca de jogos, em Você.",
      ],
    },
    apad: {
      title: "Como uso um controle?",
      lines: [
        "Conecte-o ao seu celular, tablet ou computador.",
        "Aperte qualquer botão. Um anel mostra o que você vai escolher.",
        "Aperte o pequeno botão de controle para ver o que cada botão faz.",
      ],
    },
    "what-does-ruken-cost": {
      title: "Quanto custa o Ruken?",
      lines: [joining.beta, joining.price],
      action: { href: "/join", label: joining.title },
    },
    mblack: {
      title: "Meu jogo mostra uma tela preta",
      lines: [
        "Abra o Estúdio e depois seu jogo. Em Experimente antes, toque em Jogar.",
        "Confira se o index.html está direto na pasta que você escolheu.",
        "Confira os nomes de arquivos no index.html. Tire a barra do começo de um nome como /game.js.",
      ],
      action: studio,
    },
    msent: {
      title: "Por que meu jogo foi devolvido?",
      lines: [
        "Abra o Estúdio e depois seu jogo. A nota diz o que corrigir.",
        "Corrija o que está marcado em vermelho.",
        "Volte ao seu jogo e toque em Enviar de novo.",
      ],
      action: studio,
    },
    "why-we-check-games": {
      title: maker.rooms.whyCheck,
      lines: [
        "Uma pessoa joga cada jogo antes de ele sair. Queremos que os jogadores recebam o jogo que viram na página dele.",
        "Conferimos se ele abre, se é um jogo, se combina com a própria página e se não há nada que os termos proíbem.",
        "Para um jogo novo, veja no Estúdio qual é o próximo dia de decisão. " + maker.checks.decisions,
        "Abra seu jogo no Estúdio para ver como foi. Se ele for aceito, pode ir ao ar. Se devolvermos, dizemos por quê, para você corrigir e enviar de novo.",
      ],
      action: studio,
    },
    // Only where somebody can be paid (src/features/pages/help/articles.ts).
    mpaid: {
      title: "Quando eu recebo?",
      lines: [
        "Uma vez por mês, a partir do dia 15, pelo mês anterior. Se os bancos não abrirem nesse dia, pagamos a partir do próximo dia em que abrirem.",
        "Adicione um banco ou uma carteira USDC antes do dia 10, no Estúdio, em Dinheiro. Na primeira vez, há também uma verificação de identidade e um formulário fiscal.",
        "Pagamos quando você tiver US$ 25 a receber. Até lá, seu dinheiro fica guardado e vai somando.",
        "Seu extrato mostra de onde veio o dinheiro, linha por linha.",
      ],
      note: "Ainda não podemos pagar pessoas com menos de 18 anos. O dinheiro delas está seguro.",
      action: { label: "Abrir Dinheiro", href: "/studio/money" },
    },
    "how-the-feed-works": {
      title: "Como o feed funciona",
      lines: ["É assim que o Ruken escolhe os jogos que você vê."],
    },
    "get-your-game-on-ruken": { title: "Coloque seu jogo no Ruken", lines: [first], action: studio },
    "try-it-early": {
      title: "Deixar as pessoas testarem meu jogo antes",
      lines: [
        "Em “Quando as pessoas podem jogar?”, escolha “No dia que eu escolher”. Primeiro analisamos seu jogo, e ele sai sozinho nesse dia.",
        "Até lá, abra o Estúdio, depois seu jogo e depois Testadores. Envie o link ou deixe os jogadores pedirem.",
        "Quando alguém pedir, responda ali. Avisamos as pessoas para quem você disser sim.",
        "O teste acaba assim que seu jogo sai.",
      ],
      action: studio,
    },
    github: {
      title: "Coloque seu jogo no GitHub",
      lines: ["O GitHub é um site grátis que guarda os arquivos do seu jogo. O Ruken copia seu jogo de lá."],
      action: { href: "https://github.com/new", label: "Criar um repositório no GitHub" },
    },
    "ruken-kit": {
      title: "Pause e silencie seu jogo com o Ruken",
      lines: [
        "O kit do Ruken é um script pequeno. Ele avisa seu jogo quando parar e quando desligar o som.",
        "Coloque a primeira linha abaixo no index.html, antes do script do seu jogo.",
        "Coloque as outras linhas no seu jogo e complete com o que faz ele parar e o que desliga o som.",
        "Abra o Estúdio e depois seu jogo. Em Experimente antes, toque em Jogar. Pause, e seu jogo deve parar.",
      ],
      note: "Seu jogo funciona mesmo se o kit não carregar.",
      action: studio,
    },
    terminal: {
      title: "Envie seu jogo por um terminal",
      lines: [
        "Instale o Node 22 ou mais novo em nodejs.org. É grátis.",
        "Rode a primeira linha abaixo. Seu navegador abre. Toque em Sim, uma vez só.",
        "Rode a segunda linha com o nome do seu jogo. Ela responde com o endereço dele no Ruken.",
        "Rode a terceira linha com esse endereço e seu próprio arquivo .zip. O index.html deve estar direto nele.",
        "Rode npx @ruken/cli help all para ver tudo o mais que dá para fazer por um terminal.",
      ],
      note: "Você pode tirar o acesso de um computador quando quiser, em ruken.io/me/computers.",
      action: studio,
    },
    "record-screen": { title: "Grave sua tela", lines: [record, ...clips] },
    // The engines' menus are named as they are in English.
    "web-game": {
      title: "Coloque um jogo da web no Ruken",
      lines: [
        "Feito com Three.js, PixiJS, Phaser ou seu próprio código? Rode o build do seu projeto. Em muitos projetos, é npm run build.",
        "Abra a pasta que ele cria, muitas vezes chamada dist. Confira se o index.html está direto nela.",
        'Olhe dentro do index.html. Os nomes de arquivos não podem começar com uma barra. Com o Vite, coloque base: "./" no vite.config.js e faça o build de novo.',
      ],
      action: studio,
    },
    godot: {
      title: "Coloque um jogo do Godot no Ruken",
      lines: [
        "No Godot 4, abra Project e depois Export. Aperte Add e escolha Web. Se o Godot pedir os modelos de exportação (export templates), deixe que ele baixe.",
        "Deixe Thread Support e Extensions Support desligados.",
        "Aperte Export Project. Crie uma pasta nova e vazia e salve o jogo nela como index.html. Não mude o nome dos arquivos depois.",
      ],
      action: studio,
    },
    unity: {
      title: "Coloque um jogo do Unity no Ruken",
      lines: [
        "No Unity 6, abra File e depois Build Profiles. Escolha Web e aperte Switch Platform. Em versões mais antigas, é Build Settings e WebGL.",
        "Web não aparece? Abra o Unity Hub e adicione Web Build Support à sua versão do Unity.",
        "Aperte Build e escolha uma pasta nova e vazia. O Unity coloca nela o index.html, a pasta Build e a TemplateData. Mantenha tudo junto.",
      ],
      action: studio,
    },
    gamemaker: {
      title: "Coloque um jogo do GameMaker no Ruken",
      lines: [
        "No GameMaker, aperte o botão de alvo (target) no canto superior direito e escolha HTML5. O que se chama GX é diferente e não funciona aqui.",
        "Abra Build e depois Create Executable. Salve como zip.",
        "Abra o zip e passe tudo para uma pasta nova e vazia. Confira se o index.html está nela.",
      ],
      action: studio,
    },
    bevy: {
      title: "Coloque um jogo do Bevy no Ruken",
      lines: [
        "O build para a web de um jogo do Bevy é feito com a Bevy CLI, uma ferramenta da comunidade do Bevy. Instale-a primeiro.",
        "Abra um terminal na pasta do seu jogo e rode o comando abaixo.",
        "Seu jogo está em target/bevy_web, dentro de uma pasta com o nome dele. Confira se o index.html está direto nessa pasta.",
      ],
      action: studio,
    },
    unreal: {
      title: "Coloque um jogo da Unreal no Ruken",
      lines: [
        "Você precisa da Unreal Engine 5.9 ou mais nova, no Windows. A versão dela para a web é nova. Primeiro, configure tudo com o guia da Epic, no link abaixo.",
        "Feito só com Blueprints? Antes, adicione uma classe C++, em Tools, New C++ Class. Sem uma, a Unreal não consegue empacotar o jogo para a web.",
        "Abra Platforms e depois Package Project. Em Package For, escolha Wasm. Em Build Configuration, escolha Shipping.",
        "No mesmo menu, aperte Package Project e escolha uma pasta vazia. Seu jogo é a pasta chamada Wasm dentro dela.",
        "Faça um .zip dessa pasta Wasm. Deixe de fora a que se chama Wasm-Debug.",
      ],
      note: "Tem um jogo mais antigo que a Unreal 4 empacotou para HTML5? Se ele abre a partir de um index.html e nenhum arquivo passa de 50 MB, talvez funcione também.",
      action: studio,
    },
  },
  /** The guides for each engine share their ending, and each says what tends to go wrong with it. */
  engines: {
    title: "Feito com um motor de jogo?",
    then: "Depois, coloque no Ruken",
    ship: [
      "Faça um .zip com tudo o que está nessa pasta, com o index.html na pasta principal.",
      "No Estúdio, quando ele perguntar onde estão os arquivos do seu jogo, escolha No meu computador. Depois, escolha o .zip. Seu jogo está no GitHub? Escolha No GitHub, depois seu projeto e a pasta que tem o index.html dentro.",
      "Em Experimente antes, aperte Jogar.",
    ],
    /** Unreal's files are too big for GitHub. */
    zip: [
      "No Estúdio, quando ele perguntar onde estão os arquivos do seu jogo, escolha No meu computador. Depois, escolha o .zip.",
      "Em Experimente antes, aperte Jogar. Use o Chrome ou o Edge em um computador.",
    ],
    zipSize:
      "Em um jogo da Unreal, o Ruken aceita arquivos de até 200 MB cada. O jogo inteiro pode ter até 500 MB, em até 1.500 arquivos.",
    size: "O Ruken aceita arquivos de até 50 MB cada. O jogo inteiro pode ter até 500 MB, em até 1.500 arquivos.",
    fixes: "Se ele não abrir",
    fix: {
      "web-game": [
        "Uma tela preta muitas vezes quer dizer que o jogo não encontra um arquivo. Um nome como /game.js deve ser game.js.",
        "Envie a pasta que seu build cria, não a que tem seu código-fonte.",
      ],
      godot: [
        "Confira se Thread Support e Extensions Support estão desligados e exporte de novo. O Ruken não consegue rodar um jogo que precisa deles.",
        "Em Project Settings, use o renderizador Compatibility. É o que funciona na web.",
        "Jogos escritos em C# ainda não podem ter uma versão para a web no Godot 4.",
      ],
      unity: [
        "Em Player Settings, desligue native C/C++ multithreading e faça o build de novo. O Ruken não consegue rodar um jogo que precisa disso.",
        "Confira se a pasta Build veio junto com o index.html.",
      ],
      gamemaker: [
        "Veja se o index.html está na pasta principal do .zip, não dentro de outra pasta.",
        "Não use show_message. A caixa dele não abre no Ruken.",
      ],
      bevy: [
        "Confira se você fez o build com --bundle. Ele junta o index.html e sua pasta assets.",
        "Algum arquivo passa de 50 MB? Desligue os recursos do Bevy que seu jogo não usa e faça o build de novo.",
      ],
      unreal: [
        "Só o Chrome e o Edge conseguem rodar, e o jogo vai melhor em um computador. No Safari e no Firefox, o Ruken diz aos jogadores qual navegador usar.",
        "Ele começa no nível errado? Em Project Settings, abra Maps & Modes e defina Game Default Map.",
      ],
    },
    install: { label: "Instalar a Bevy CLI", href: "https://thebevyflock.github.io/bevy_cli/cli/install.html" },
    epic: {
      label: "Ler o guia da Epic",
      href: "https://dev.epicgames.com/documentation/en-us/unreal-engine/packaging-your-project-for-webassembly",
    },
    command: "bevy build --release web --bundle",
  },
  feed: [
    {
      title: "Como funciona hoje",
      lines: [
        "Todo mundo vê o mesmo feed.",
        "Todo jogo novo tem um começo justo. Os jogos novos ficam perto do topo para serem vistos. Os bons jogos sobem porque as pessoas os jogam.",
        "Só conta jogar de verdade. O jogo está na sua tela, e você está usando. Um jogo esquecido em uma aba escondida não soma nada.",
        "Um autor jogando o próprio jogo não soma nada. A equipe do Ruken jogando também não.",
        "Jogos que estão empatados trocam de lugar de um dia para o outro.",
        "Quando você já viu todos os jogos, o feed recomeça. Enquanto o Ruken tiver só um, ele acaba depois desse.",
        "Jogos feitos para adultos não aparecem no feed.",
        "Para autores. Você pode adicionar mais de um clipe por jogo. Se as pessoas assistem ao seu clipe mas não tocam em Jogar, nós avisamos. Números, no Estúdio, mostra qual clipe faz mais pessoas jogarem.",
        "O que guardamos só para nós. Não contamos os números exatos, para que ninguém possa trapacear no feed.",
      ],
    },
    {
      title: "O que nunca fazemos",
      lines: [
        "Ninguém pode pagar para um jogo subir no feed. Pagar mais não soma nada.",
        "O Ruken não tem anúncios.",
        "Não vendemos seus dados.",
        "Todos os números que mostramos, como partidas e curtidas, vêm de pessoas reais.",
      ],
    },
  ],
  helper: "Deixe um assistente de IA fazer",
  copy: "Copiar o pedido",
  read: "Ler o pedido",
  copied: "Copiado. Cole no seu assistente de IA.",
  manual: "Se não der para copiar, abra Ler o pedido, selecione o texto e copie você.",
  intro:
    "Usa um assistente de IA para programar? Copie isto e cole nele. Ele prepara seu jogo para o envio. Depois, diz o que falta você fazer no Ruken.",
  prompt: [
    "Me ajude a colocar meu jogo no Ruken (ruken.io). O Ruken é um site onde as pessoas encontram jogos da web e jogam. Ele recebe um jogo em um arquivo .zip ou do GitHub e o roda em um navegador, em celulares e em computadores.",
    "Prepare meu jogo para o envio. Não mude o jeito de jogar. Pergunte antes de excluir qualquer coisa ou de publicar o jogo.",
    "Faça o jogo rodar em um navegador, começando por um arquivo chamado index.html. Se ele foi feito com um motor de jogo, exporte para a web (HTML5 ou WebGL).",
    "Faça o jogo funcionar em um celular (toque, uma tela mais alta que larga) e em um computador (mouse e teclado, uma tela mais larga que alta). Ele deve caber na janela em qualquer tamanho.",
    "Coloque o index.html direto na pasta do jogo. Use caminhos relativos, como game.js. Use só arquivos de verdade, sem links nem Git LFS. Me diga quais sites o jogo usa, para scripts, fontes ou qualquer outra coisa.",
    "Faça um .zip do jogo com o index.html na pasta principal. Se o jogo já está no GitHub, me diga o nome do repositório, o branch e a pasta que tem o index.html.",
    "Me ajude a gravar clipes do meu jogo. " + clips.join(" ") + " " + maker.questions.pictures,
    "Quando terminar, me diga como concluir em um navegador. Entrar em ruken.io, abrir o Estúdio em ruken.io/make, apertar Adicionar um jogo, responder às perguntas, experimentar o jogo, ler o acordo do autor e apertar Enviar para análise.",
  ].join("\n\n"),
  need: "Do que você precisa",
  needs: [
    "Seu jogo, rodando em um navegador. Ele começa por um arquivo chamado index.html.",
    "Seu jogo em um arquivo .zip ou no GitHub.",
    "Um clipe de alguém jogando seu jogo. Os clipes verticais são para celulares, e os horizontais, para computadores.",
    maker.questions.pictures,
    ...clips,
  ],
  steps: "Passo a passo",
  guide: [
    {
      title: "1. Entre para o Ruken",
      lines: [
        "Crie sua conta no Ruken com seu e-mail. Enviamos um código para confirmar que é você. Já tem conta? Entre.",
      ],
    },
    {
      title: "2. Adicione seu jogo",
      lines: [
        "Abra o Estúdio. Dê um nome ao seu estúdio e aperte Adicionar um jogo.",
        "Dê ao seu jogo um nome e uma linha sobre ele. Depois, adicione os arquivos. Estão no seu computador? Escolha um .zip com o index.html na pasta principal. Estão no GitHub? Conecte, escolha seu projeto e diga ao Ruken qual branch e qual pasta têm o index.html.",
        "Adicione clipes e imagens, conte aos jogadores sobre seu jogo e escolha de que tipo ele é. Diga como se joga, quais sites ele usa e o que há nele. Nenhum jogo pode ter pornografia, jogos de azar ou anúncios.",
        "Escolha quando as pessoas podem jogar. Para deixar alguém testar antes, abra Testadores no seu jogo e envie o link.",
      ],
    },
    {
      title: "3. Confira e envie",
      lines: [
        "Em Experimente antes, aperte Jogar. Confira suas respostas. Na primeira vez, leia o acordo do autor e aperte Concordo. Aperte Enviar para análise.",
      ],
    },
    {
      title: "4. Espere uma pessoa olhar",
      lines: [
        "Uma pessoa analisa cada jogo. A página do seu jogo no Estúdio diz quando você vai ter uma resposta. Se devolvermos, ela diz o que corrigir. Corrija e envie de novo.",
      ],
    },
    {
      title: "5. Os jogadores encontram seu jogo",
      lines: [
        "Quando está no ar, seu jogo tem um link próprio, como ruken.io/g/your-game. Aperte Ver no Ruken para pegá-lo.",
      ],
    },
  ],
  // Step 4 once Ruken's AI looks at a game first (src/features/pages/check.ts).
  aiFirst: {
    title: "4. Espere a resposta",
    lines: [
      "Nossa IA olha primeiro e só recusa o que é claramente um não, como um jogo que não abre ou que tem anúncios. Uma pessoa joga todo o resto. A página do seu jogo no Estúdio diz quando você vai ter uma resposta. Se devolvermos, ela diz o que corrigir. Corrija e envie de novo.",
    ],
  },
  later: "Mude depois",
  change:
    "Abra seu jogo no Estúdio para mudar qualquer coisa. Uma pessoa analisa a mudança, e os jogadores continuam jogando a versão antiga enquanto você espera. Você pode tirar seu jogo do Ruken quando quiser.",
  fixes: "Se o Ruken não conseguir abrir seu jogo",
  fix: [
    maker.gameFiles.noFolder,
    maker.gameFiles.noIndex,
    "Troque links e arquivos guardados com Git LFS pelos próprios arquivos.",
  ],
  github: [
    "Crie uma conta grátis no GitHub.",
    "Crie um repositório novo. É assim que o GitHub chama o lugar que guarda um jogo. Dê a ele o nome do seu jogo.",
    "Envie os arquivos do seu jogo, tudo o que está na pasta que tem o index.html. O GitHub aceita até 100 arquivos por vez. Se você tem mais, envie em algumas vezes.",
    "Salve. O GitHub chama isso de “Commit changes”.",
    "Volte ao Ruken e escolha Conectar o GitHub.",
  ],
  folder: "Arrume a pasta do seu jogo",
  setup: [
    "O Ruken abre seu jogo a partir de um arquivo chamado index.html.",
    "Primeiro, abra o index.html no seu próprio computador. Se seu jogo roda no navegador, está pronto.",
    "Se seu jogo foi feito com uma ferramenta de criar jogos, exporte para a web primeiro. A ferramenta pode chamar isso de “Web” ou “HTML5”.",
    "Se o index.html fica dentro de outra pasta, diga ao Ruken qual é. Em Qual pasta? escreva o nome dela, como web/build.",
  ],
  recording: [
    {
      title: "Em um celular ou tablet",
      devices: [
        {
          title: "iPhone ou iPad",
          lines: [
            "Abra Ajustes e depois Central de Controle. Adicione Gravação de Tela.",
            "Deslize para baixo a partir do canto superior direito da tela. Em um iPhone com botão de Início, deslize para cima a partir da parte de baixo.",
            "Aperte o botão redondo de gravar. Espere a contagem de três.",
            "Abra seu jogo e jogue.",
            "Deslize para baixo de novo e aperte o botão de gravar para parar. Seu vídeo está em Fotos.",
          ],
        },
        {
          title: "Celular Android",
          lines: [
            "Deslize para baixo a partir do topo da tela. Deslize de novo se precisar.",
            "Escolha Gravar tela. Alguns celulares chamam de Gravador de tela.",
            "Aperte Iniciar.",
            "Abra seu jogo e jogue.",
            "Deslize para baixo e aperte Parar. Seu vídeo está em Fotos ou Galeria.",
          ],
        },
      ],
    },
    {
      title: "Em um computador",
      devices: [
        {
          title: "Computador com Windows",
          lines: [
            "Abra seu jogo no navegador.",
            "Aperte a tecla Windows e a letra G ao mesmo tempo. A Game Bar abre.",
            "Para o vídeo vertical, primeiro deixe a janela do navegador mais alta que larga, como a tela de um celular. Para o horizontal, deixe-a mais larga que alta.",
            "Escolha Capturar e depois o botão redondo de gravar.",
            "Jogue seu jogo e escolha o botão de parar. Seu vídeo está na pasta Vídeos, em Capturas.",
          ],
        },
        {
          title: "Mac",
          lines: [
            "Abra seu jogo no navegador.",
            "Aperte Shift, Command e 5 ao mesmo tempo.",
            "Para o vídeo horizontal, escolha Gravar Tela Inteira e depois Gravar.",
            "Para o vídeo vertical, escolha Gravar Parte Selecionada. Arraste a caixa até ela ficar mais alta que larga, como a tela de um celular, e escolha Gravar.",
            "Jogue seu jogo e aperte o botão de parar no topo da tela.",
            "Seu vídeo está na Mesa. O Ruken aceita esse tipo de arquivo.",
          ],
        },
      ],
    },
    {
      title: "Grande demais?",
      devices: [
        {
          title: "Um celular ou tablet",
          lines: [
            "Abra seu vídeo em Fotos.",
            "Escolha Editar.",
            "Arraste para dentro as duas pontas da faixa na parte de baixo, até sobrar só a parte que você quer.",
            "Escolha OK. Está salvo.",
          ],
        },
        {
          title: "QuickTime Player",
          lines: [
            "Abra seu vídeo no QuickTime Player. Ele vem em todo Mac.",
            "Escolha Editar e depois Encurtar.",
            "Arraste as duas pontas amarelas para dentro e escolha Encurtar.",
            "Escolha Arquivo e depois Salvar.",
          ],
        },
      ],
    },
  ],
} as const satisfies HelpWordsShape;
