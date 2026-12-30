import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { CreatorsWords } from "./shape.ts";

// The three rules of ./en.ts hold here too: nothing says when something will happen, but for how long we keep an unlinked channel, nothing says
// or hints why a post is being checked, and nothing says that a person looks at every clip, because our AI does.
const n = countsIn("pt-BR");
const connection = "Confira o Wi-Fi ou os dados móveis e tente de novo.";
const didntSend = "Não foi enviado. " + connection;
const retry = "Tentar de novo";
const tell = "Vamos avisar na sua caixa de entrada.";
const looks = "Nossa IA olha cada clipe de fã antes que outras pessoas o vejam.";
const length = "Os clipes de fã têm de 15 a 60 segundos.";
const nobodyElse = "Ninguém mais pode ver o clipe agora.";
const times = (shown: string, count: number) => n(count, { one: `${shown} vez`, other: `${shown} vezes` });
const clips = (count: number) => n(count, { one: "# clipe", other: "# clipes" });
const fanClips = (count: number) => n(count, { one: "# clipe de fã", other: "# clipes de fã" });

export const words = {
  locale: "pt-BR",
  connection,
  retry,
  loading: "Carregando",
  failed: "Não carregou",
  missing: "Isto não está aqui.",
  limited: "Você fez isso muitas vezes. Espere um pouco e tente de novo.",
  changed: "Isto mudou desde que você abriu. Olhe de novo.",
  places: { twitch: "Twitch", kick: "Kick" },

  // The tile on the Studio's home. `clips` and `streams` are for while only one of the two is open.
  tile: {
    title: "Estúdio do criador",
    count: fanClips,
    linked: (places: string) => `Conectado: ${places}`,
    both: "Twitch e Kick",
    /** After how many there are. */ waiting: "aguardando análise",
    empty: {
      both: "Publique clipes de jogos que você adora e mostre suas transmissões da Twitch ou da Kick.",
      clips: "Publique clipes de jogos que você adora.",
      streams: "Mostre suas transmissões da Twitch ou da Kick.",
    },
    post: "Publicar um clipe de fã",
    link: "Conectar sua transmissão",
  },

  home: {
    title: "Estúdio do criador",
    studio: "Voltar ao Estúdio",
    studioName: "Estúdio",
    back: "Voltar ao Estúdio do criador",
    post: "Publicar um clipe de fã",
    clips: "Seus clipes de fã",
    streams: "Suas transmissões",
    /** Links one. */ link: "Conectar",
    none: "Nenhum clipe de fã ainda",
    noneLine: "Publique um clipe de um jogo que você adora. Ele aparece no feed com seu nome.",
    streamsLine:
      "Entre ao vivo na Twitch ou na Kick enquanto joga um jogo do Ruken, e as pessoas veem sua transmissão no feed.",
    live: (place: string) => `Você está ao vivo na ${place}`,
    liveLine: (game: string) => `Jogando ${game}. As pessoas veem sua transmissão no feed e na página do jogo.`,
    see: "Ver",
    // Live there, and not here. The reasons are what they can change, and nothing else. All but `game` are words of `CreatorChannel.answer`.
    notHere: (place: string) => `Ao vivo na ${place}, mas não no Ruken`,
    notHereWhy: {
      game: "Você não está jogando um jogo do Ruken que permite transmissões, então ela não aparece no Ruken.",
      grown_ups: "Sua transmissão está marcada como não sendo para todo mundo, então ela não aparece no Ruken.",
      unsure: "Não dá para saber se sua transmissão é para todo mundo, então ela não aparece no Ruken.",
    },
    how: "Jogue no Ruken enquanto transmite, e sua transmissão aparece aqui.",
  },

  // Where one of your clips stands. The keys are `data-post`. Beside `checking` the page says nothing else, whatever it is checked for.
  state: {
    draft: "Falta terminar",
    making: "Preparando",
    failed: "Não deu certo",
    waiting: "Aguardando análise",
    shown: "No feed",
    "sent-back": "Devolvido",
    "asked-again": "Nova análise pedida",
    "taken-down": "Tirado do ar",
    hidden: "Escondido",
    checking: "Estamos analisando este clipe",
  },
  why: {
    sexual: { what: "Ele mostra ou diz algo sexual.", fix: "Tire essa parte e envie de novo." },
    violence: { what: "Ele tem sangue ou crueldade demais.", fix: "Tire essa parte e envie de novo." },
    hateful: {
      what: "Ele é ofensivo ou de ódio.",
      fix: "Os clipes de fã são para todo mundo. Tire essa parte e envie de novo.",
    },
    scam: { what: "Ele parece um golpe ou pede senhas.", fix: "Tire essa parte e envie de novo." },
    private_info: {
      what: "Ele mostra dados pessoais de alguém.",
      fix: "Tire nomes, números e endereços e envie de novo.",
    },
    not_for_kids: {
      what: "Ele não é adequado para crianças.",
      fix: "Os clipes de fã são para todo mundo. Tire essa parte e envie de novo.",
    },
    other_game: {
      what: "Não é o jogo que você escolheu.",
      fix: "Escolha um clipe deste jogo ou publique o seu no jogo certo.",
    },
    unsure: { what: "Não conseguimos ter certeza sobre este.", fix: "Experimente outra parte do seu vídeo." },
    music: {
      what: "Ele tem música que não podemos usar.",
      fix: "Tire a música, ou use uma que você fez, e envie de novo.",
    },
    copied: { what: "O vídeo é de outra pessoa.", fix: "Publique só vídeos que você fez." },
    blurry: { what: "Ele está embaçado demais para ver.", fix: "Envie um mais nítido." },
    shows_you: {
      what: "Ele mostra quem você é.",
      fix: "Deixe de fora seu rosto, seu nome completo e sua escola e envie de novo.",
    },
    other: { what: "Ele quebra nossas regras.", fix: "Experimente outro clipe." },
  },
  broke: {
    too_short: `Ele é curto demais. ${length}`,
    too_long: `Ele é longo demais. ${length}`,
    too_slow: "Este clipe demorou demais para ficar pronto. Experimente outro.",
    unreadable: "Não conseguimos abrir este vídeo. Salve de novo como vídeo e escolha-o.",
    ours: "Não conseguimos preparar este clipe. Tente de novo.",
  },

  // One of your clips, on its own page and as a row of the list.
  clip: {
    back: "Seus clipes de fã",
    of: (game: string) => `Clipe de fã de ${game}`,
    by: (maker: string) => `de ${maker}`,
    play: "Ver seu clipe",
    noSound: "Este clipe não tem som.",
    sent: (ago: string) => `Enviado ${ago}`,
    tell,
    looks,
    draft: "Continue de onde parou.",
    goOn: "Continuar",
    sentBack: "Por que devolvemos",
    takenDown: "Por que tiramos do ar",
    pickAnother: "Escolher outro vídeo",
    // Under Hidden. `game` is one sentence for a game that is off, a maker who takes no clips, a game for older players and a block, so nobody
    // can tell from it that they were blocked. `else` is for every other reason that isn't theirs to know.
    hidden: {
      game: (game: string) =>
        `${game} não mostra seu clipe agora, então ninguém mais o vê. Se isso mudar, ele volta sozinho.`,
      ready: "Preparando seu clipe de novo. " + nobodyElse,
      else: nobodyElse,
    },
    // How often, and never who.
    watched: (shown: string, count: number) => `Visto ${times(shown, count)}`,
    tapped: (shown: string) => `Toques em Jogar: ${shown}`,
    likes: (shown: string, count: number) => n(count, { one: `${shown} curtida`, other: `${shown} curtidas` }),
    see: "Ver no feed",
    share: "Compartilhar",
    remove: "Excluir clipe",
    removed: "Clipe excluído",
    notRemoved: "Não foi excluído. " + connection,
    askAgain: "Pedir nova análise",
    dontAgree: "Não concorda?",
  },

  post: {
    title: "Publicar um clipe de fã",
    at: (step: number, of: number) => `${step} de ${of}`,
    back: "Voltar",
    next: "Avançar",
    toGame: "Voltar ao jogo que você escolheu",
    toClip: "Voltar ao seu clipe",
    signIn: "Entre para publicar um clipe de fã",
    age: "Primeiro, diga sua data de nascimento",
    young: "Você pode publicar clipes de fã quando tiver 18 anos.",
    closed: "Publicar clipes de fã está desligado por um tempo.",
    rest: "Os clipes de fã estão em pausa. Tente de novo amanhã.",
    limit: {
      going: (count: number) =>
        n(count, {
          one: "Você tem # clipe a caminho. Espere ele ficar pronto e publique o próximo.",
          other: "Você tem # clipes a caminho. Espere um ficar pronto e publique o próximo.",
        }),
      hour: (count: number) =>
        `Você publicou ${clips(count)} na última hora. Faça uma pausa e depois publique o próximo.`,
      day: (count: number) => `Você publicou ${clips(count)} hoje. Tente de novo amanhã.`,
      everyone: "Chegaram muitos clipes hoje. Tente de novo amanhã.",
      kept: (count: number) =>
        `Você tem ${fanClips(count)}, e esse é o máximo que pode manter. Exclua um para publicar outro.`,
    },
    game: {
      title: "Qual é o jogo?",
      search: "Buscar jogos",
      hint: "Busque o jogo do seu clipe.",
      none: (typed: string) => `Nenhum jogo chamado "${typed}". Confira a escrita.`,
      failed: "A busca não funcionou. " + connection,
      played: "Jogos que você jogou",
      off: "Clipes de fã desligados",
      isOff: (game: string) => `${game} não está aceitando clipes de fã`,
      isOffLine: (maker: string) => `${maker} desligou os clipes de fã deste jogo.`,
      // For a block and for a game they are too young for. It never says which.
      no: "Você não pode publicar um clipe deste jogo",
      another: "Escolher outro jogo",
    },
    file: {
      title: (game: string) => `Adicione seu clipe de ${game}`,
      again: (game: string) => `Escolha um clipe novo de ${game}`,
      againLine: "Seu texto continua. O clipe novo toma o lugar do antigo.",
      line: "Um vídeo editado do seu celular ou computador, de 15 a 60 segundos. Vertical ou horizontal. Sem músicas que não sejam suas.",
      pick: "Escolher um vídeo",
      another: "Escolher outro vídeo",
      sending: "Enviando seu clipe",
      part: (percent: string) => `${percent} enviado`,
      stop: "Parar",
      stopped: "Você parou, então nada foi enviado.",
      failed: "Não foi enviado",
      failedLine: connection,
      ready: "Pronto",
      shape: { upright: "Vertical", wide: "Horizontal" },
      about: (shape: string, time: string) => `${shape} · ${time}`,
      // How long it is comes in as minutes and seconds, and a 0 isn't said.
      is: (minutes: number, seconds: number) =>
        `Ele tem ${[minutes !== 0 && n(minutes, { one: "# minuto", other: "# minutos" }), (minutes === 0 || seconds !== 0) && n(seconds, { one: "# segundo", other: "# segundos" })].filter(Boolean).join(" e ")}`,
      tooLong: `${length} Corte um pedaço e escolha de novo.`,
      tooShort: `${length} Escolha um mais longo.`,
      unreadable: "Não conseguimos abrir este vídeo",
      unreadableLine: "Salve de novo como vídeo no celular ou no editor e escolha-o.",
      tooBig: "Este vídeo é grande demais",
      tooBigLine: (most: string) =>
        `Os clipes de fã podem ter até ${most}. Deixe-o mais curto ou menor e tente de novo.`,
      // Only in a preview, never on the live site.
      sample: "Aqui só dá para enviar os clipes de exemplo do Ruken.",
      daily: "Você adicionou 5 vídeos a este clipe hoje. Tente de novo amanhã.",
      total: "Você adicionou 20 vídeos a este clipe. Exclua-o e comece um novo.",
    },
    say: {
      title: "Diga algo, se quiser",
      hint: "Por exemplo: o que você fez ou uma dica",
      seen: "As pessoas veem isto com seu clipe.",
      left: (used: string, of: string) => `${used} de ${of} caracteres`,
      most: (of: string) => `Até ${of} caracteres.`,
      preview: "Como fica no feed",
      yours: "Publique só o que você fez e pode compartilhar.",
      young: "Os outros veem seu apelido no clipe, e nenhuma foto sua.",
      money: "Se este clipe ganhar dinheiro, não podemos pagar você antes dos 18 anos.",
      wait: "Seu clipe ainda está sendo enviado. Mantenha esta página aberta.",
      send: "Enviar para análise",
      sending: "Enviando…",
      failed: didntSend,
    },
    sent: { title: "Enviado para análise", line: `${looks} ${tell}`, another: "Publicar outro" },
  },

  // Linking Twitch or Kick. What they read before they go there is what they say yes to.
  channel: {
    preview: {
      title: (place: string) => `Experimente conectar a ${place}`,
      line: "Escolha um canal de mentira. Isto fica só no Ruken.",
      no: "Dizer não",
      down: "Simular uma falha",
    },
    title: "Conecte onde você transmite",
    line: "Mostramos sua transmissão ao vivo no Ruken, ao lado do jogo que você está jogando, com seu nome e quantas pessoas estão vendo.",
    sees: "Só vemos seu nome lá, se você está ao vivo, o título da transmissão e quantas pessoas estão vendo. Não podemos publicar nem mudar nada.",
    link: (place: string) => `Conectar ${place}`,
    opens: (place: string) => `Abre a ${place} para você dizer sim`,
    young: "Você pode conectar uma transmissão quando tiver 18 anos.",
    asking: (place: string) => `Diga sim na ${place}. Estamos esperando você aqui.`,
    cancel: "Cancelar",
    linked: (place: string) => `${place} conectada`,
    unlinked: (place: string) => `${place} desconectada`,
    is: {
      none: "Não conectada",
      linked: "Conectada",
      "on-air": "Ao vivo agora",
      "not-here": "Ao vivo, fora do Ruken",
      stopped: "Não aparece",
    },
    wrong: {
      failed: (place: string) =>
        `A ${place} não foi conectada. Confira o Wi-Fi ou os dados móveis, tente de novo e diga sim na ${place}.`,
      said_no: (place: string) => `Você disse não na ${place}, então nada foi conectado.`,
      stale: (place: string) => `Isso demorou demais. Aperte Conectar ${place} de novo.`,
      taken: (place: string) =>
        `Essa conta da ${place} está conectada a outro membro. Entre na ${place} com a sua conta e tente de novo.`,
      down: (place: string) => `A ${place} não está respondendo. Tente de novo mais tarde.`,
      kept: (place: string) => `Você não pode conectar essa conta da ${place} agora.`,
    },
    gone: (place: string) => `Não encontramos mais sua conta da ${place}. Conecte-a de novo.`,
    reported: "Alguém denunciou sua transmissão, então uma pessoa olha primeiro.",
    off: "Suas transmissões não aparecem no Ruken agora.",
    offLine: tell,
    unlink: {
      go: "Desconectar",
      ask: (place: string) => `Desconectar a ${place}?`,
      line: "Suas transmissões param de aparecer no Ruken. Você pode conectar de novo quando quiser.",
      keeps:
        "Escondemos a conexão agora e a excluímos depois de 7 dias. Se uma pessoa ainda precisar olhar uma transmissão sua, guardamos até ela olhar.",
      stay: "Manter conectada",
      failed: (place: string) => `A ${place} não foi desconectada. ${connection}`,
    },
  },

  // A post in the feed, on its own address and in the lists of what you liked, saved and reposted.
  feed: {
    fanClip: "Clipe de fã",
    live: "AO VIVO",
    liveNow: "Ao vivo agora",
    more: "mais",
    less: "menos",
    who: (name: string) => `Página de ${name}. Quem fez isto foi ${name}, não o autor do jogo.`,
    watching: (shown: string) => `${shown} assistindo`,
    watchingSaid: (shown: string) => `Ao vivo agora, ${shown} assistindo`,
    ago: agoIn("pt-BR", "agora mesmo"),
    was: (name: string, place: string) => `${name} esteve ao vivo na ${place}`,
    ended: (ago: string) => `terminou ${ago}`,
    watch: "Assistir aqui",
    watchOn: (place: string) => `Assistir na ${place}`,
    openOn: (place: string) => `Abrir na ${place}`,
    // What a shared link shows. Never whose it is.
    preview: { clip: "Um clipe de fã no Ruken", stream: "Uma transmissão ao vivo no Ruken" },
    // Under More. Both of the last two are one press: it hides everything they post from this person's feed.
    report: { clip: "Denunciar este clipe", stream: "Denunciar esta transmissão" },
    notForMe: "Não me interessa",
    stop: {
      clip: (name: string) => `Parar de mostrar os clipes de ${name}`,
      stream: (name: string) => `Parar de mostrar as transmissões de ${name}`,
    },
    stopLine: "Os clipes e as transmissões dessa pessoa não vão aparecer no seu feed.",
    stopped: (name: string) => `Você não vai ver os clipes nem as transmissões de ${name} no seu feed.`,
    gone: "Isto não está mais no ar.",
  },

  // Watch here. Nothing of Twitch's loads before the first press.
  viewer: {
    title: (name: string) => `${name}, ao vivo`,
    on: (place: string) => `Ao vivo na ${place}`,
    wasOn: (place: string) => `Esteve ao vivo na ${place}`,
    back: "Voltar ao feed",
    first: (place: string) => `Quem exibe isto é a ${place}, que pode guardar cookies no seu aparelho.`,
    loading: "Carregando a transmissão",
    narrow: "Vire o celular de lado para assistir aqui.",
    wont: "Esta transmissão não abre",
    wontLine: connection,
    over: (name: string) => `A transmissão de ${name} terminou`,
    overLine: (game: string) => `Obrigado por assistir. ${game} está a um toque de você.`,
    play: (game: string) => `Jogar ${game}`,
  },

  // The rest of the card is `report`, in ../pt-BR.ts, without its last line. `child` hides the post until a person has looked, and the card doesn't say so.
  report: {
    clip: "Denunciar este clipe de fã",
    stream: "Denunciar esta transmissão",
    aboutClip: (name: string, game: string) => `Clipe de fã de ${name} · do jogo ${game}`,
    aboutStream: (name: string, place: string, game: string) => `${name}, ao vivo na ${place} · jogando ${game}`,
    // The keys are the words of `CreatorReport.reason`.
    reasons: {
      clip: {
        other_game: "Não é este jogo",
        child: "Pode fazer mal a uma criança",
        not_for_kids: "Não é adequado para crianças",
        hateful: "É ofensivo ou de ódio",
        scam: "É golpe ou pede senhas",
        copied: "O clipe é de outra pessoa",
        other: "Outra coisa",
      },
      stream: {
        other_game: "Não é este jogo",
        child: "Pode fazer mal a uma criança",
        not_for_kids: "Não é adequada para crianças",
        hateful: "É ofensiva ou de ódio",
        scam: "É golpe ou pede senhas",
        copied: "A transmissão é de outra pessoa",
        other: "Outra coisa",
      },
    },
    told: "Você já nos contou que isto pode fazer mal a uma criança. Estamos olhando.",
    secret: "Nunca contamos à pessoa que foi você.",
    there: (place: string) => `Denuncie na ${place} também`,
    thereLine: (place: string) => `Só a ${place} pode encerrar uma transmissão.`,
  },

  // On a game's page. `both`, `clips` and `streams` are as on the tile above.
  game: {
    title: { both: "Clipes de fã e transmissões", clips: "Clipes de fã", streams: "Transmissões ao vivo" },
    none: "Nenhum clipe de fã ainda",
    first: "Publique o primeiro.",
    noStreams: "Ninguém está ao vivo agora.",
    post: "Publicar um clipe de fã",
    mine: {
      both: "Os clipes de fã e as transmissões estão ligados para seu jogo.",
      clips: "Os clipes de fã estão ligados para seu jogo.",
      streams: "As transmissões ao vivo estão ligadas para seu jogo.",
    },
    mineOff: {
      both: "Os clipes de fã e as transmissões estão desligados para seu jogo.",
      clips: "Os clipes de fã estão desligados para seu jogo.",
      streams: "As transmissões ao vivo estão desligadas para seu jogo.",
    },
    change: "Mudar",
  },

  // On someone's page. `own` is what they read on their own.
  profile: {
    clips: "Clipes de fã",
    streams: "Transmissões",
    noClips: "Nenhum clipe de fã ainda",
    noClipsLine: "Os clipes de fã aparecem aqui.",
    live: (place: string) => `Ao vivo na ${place}`,
    playing: (game: string) => `Jogando ${game}`,
    notLive: "Não está ao vivo agora",
    opens: (place: string) => `Abre a ${place}`,
    own: {
      row: "Estúdio do criador",
      rowLine: "Seus clipes de fã",
      none: "Nenhuma transmissão conectada ainda",
      noneLine: "Conecte a Twitch ou a Kick para mostrá-las aqui.",
      link: "Conectar Twitch ou Kick",
      change: "Conectar ou desconectar",
      line: "As transmissões de jogos do Ruken aparecem no feed enquanto estão ao vivo.",
    },
    mute: "Esconder os clipes de fã e as transmissões dessa pessoa do seu feed.",
    muted: "Os clipes de fã e as transmissões dessa pessoa não vão aparecer no seu feed.",
  },

  // The card on a game's page in Studio. One switch does both, and while only one is open its words speak of nothing else.
  maker: {
    title: "No feed",
    music: "Desligue se a música do seu jogo não pode ser compartilhada.",
    up: (count: number) =>
      count === 0 ? "Nenhum ainda." : n(count, { one: "# clipe no ar.", other: "# clipes no ar." }),
    away: (game: string) => `Escondidos enquanto ${game} está fora do Ruken.`,
    off: "Desligar",
    stay: "Manter ligados",
    failed: "Não salvou. " + connection,
    both: {
      title: "Clipes de fã e transmissões",
      on: (game: string) =>
        `Os membros podem publicar clipes de ${game} e transmiti-lo. Nossa IA analisa cada clipe primeiro.`,
      isOff:
        "Desligado. Os clipes de fã ficam escondidos e as transmissões não aparecem. Ligue, e eles aparecem de novo.",
      ask: "Desligar os clipes de fã e as transmissões?",
      hidden: (count: number) =>
        `Desligado. ${n(count, { one: "O # clipe está escondido", other: "Os # clipes estão escondidos" })} e as transmissões não aparecem. Ligue, e tudo aparece de novo.`,
      line: (game: string) =>
        `Ninguém pode publicar novos clipes de ${game}, os que já estão no ar ficam escondidos, e as transmissões dele param de aparecer. Ligue de novo quando quiser, e tudo volta a aparecer.`,
    },
    clips: {
      title: "Clipes de fã",
      on: (game: string) => `Os membros podem publicar clipes de ${game}. Nossa IA analisa cada um primeiro.`,
      isOff: "Desligado. Os clipes de fã ficam escondidos. Ligue, e eles aparecem de novo.",
      ask: "Desligar os clipes de fã?",
      line: (game: string) =>
        `Ninguém pode publicar novos clipes de ${game}, e os que já estão no ar ficam escondidos. Ligue de novo quando quiser, e eles voltam a aparecer.`,
    },
    streams: {
      title: "Transmissões ao vivo",
      on: (game: string) =>
        `Os membros podem transmitir ${game} na Twitch ou na Kick, e a transmissão aparece no Ruken.`,
      isOff: "Desligado. As transmissões não aparecem. Ligue, e elas aparecem de novo.",
      ask: "Desligar as transmissões ao vivo?",
      line: (game: string) =>
        `As transmissões de ${game} param de aparecer no Ruken. Ligue de novo quando quiser, e elas voltam a aparecer.`,
    },
    // To every maker with a game, before anybody can post.
    told: {
      title: "Os clipes de fã estão chegando aos seus jogos",
      line: "Os membros vão poder publicar clipes curtos dos seus jogos. Isso já vem ligado em cada jogo, e você pode desligar na página do jogo no Estúdio.",
    },
  },

  // A row in the inbox. `streams_stopped` never says why.
  notice: {
    shown: "Seu clipe de fã está no feed.",
    sent_back: "Não pudemos colocar seu clipe de fã no feed.",
    failed: "Não pudemos usar seu clipe de fã.",
    taken_down: "Seu clipe de fã saiu do ar.",
    streams_stopped: "Suas transmissões não aparecem no Ruken agora.",
    streams_on: "Suas transmissões voltaram a aparecer no Ruken.",
    of: (game: string) => `Seu clipe de ${game}`,
  },
} satisfies CreatorsWords;
