import { countsIn } from "../counts.ts";
import type { ProfileWords } from "./shape.ts";

const n = countsIn("pt-BR");

export const words = {
  /** Stands in for a name that is hidden. Everybody has one. */
  standIn: (number: number) => `Jogador ${number}`,
  makerPage: {
    edit: "Editar página", more: "Mais", links: "Links", games: "Jogos", gameCount: (count: number) => n(count, { one: "Jogo", other: "Jogos" }), team: "A equipe", elsewhere: "Em outros lugares", share: "Compartilhar esta página",
    kinds: { label: "Mostrar como", member: "Membro", maker: "Autor", creator: "Criador" }, play: (game: string) => `Jogar ${game}`,
    gone: "Esta página não está aqui", moved: "Ela mudou de lugar ou foi tirada do ar.", back: "Voltar ao feed",
    gameOn: (site: string) => `Um jogo em ${site}`,
    title: "Dê um nome ao link.", titleLong: "O nome de um link pode ter até 60 caracteres.",
    addressLong: "Esse endereço é longo demais.", https: "Um link começa com https://",
    limit: "Você pode ter até 30 links.", kind: "Escolha um tipo de link.",
    unknown: "Ainda não temos um ícone para esse site. Adicione-o como link.",
    sections: "Escolha cada seção só uma vez.",
    photoType: "Uma foto é uma imagem JPEG, PNG ou WebP.",
    photoLarge: (size: string) => `Essa foto tem ${size} MB. Uma foto pode ter até 5 MB.`,
    photoBad: "Esse arquivo não parece uma imagem. Salve como JPEG ou PNG e tente de novo.",
    taken: "Esse já está em uso. Escolha outro.", address: "Use de 3 a 30 letras, números, pontos ou hifens.",
    name: "Use de 1 a 40 caracteres.", line: "Use até 100 caracteres.", theme: "Escolha uma das cores mostradas.",
    confirm: "Digite o endereço da sua página.", missing: "Esse link não está aqui.",
    sites: { steam: "Steam", itch: "itch.io", google: "Google Play", apple: "App Store", epic: "Epic Games", gog: "GOG" },
  },
  pageEditor: {
    title: "Sua página", back: "Voltar", save: "Salvar", saving: "Salvando…", next: "Avançar",
    failed: "Não conseguimos salvar. Tente de novo.", see: "Ver sua página",
    opened: (count: number) => n(count, { one: "Aberta # vez.", other: "Aberta # vezes." }),
    rooms: { banner: "Banner", sections: "Seções", address: "Endereço", name: "Nome", about: "Sobre você", photo: "Foto", colours: "Cores", links: "Links" },
    use: "Usar este", takeOff: "Tirar o banner", saved: "Salvo",
    sections: { links: "Links", activity: "O que os amigos veem", reposts: "Reposts", reviews: "Avaliações", games: "Jogos" },
    questions: {
      banner: "Escolha um banner para sua página", sections: "O que vai na sua página?",
      address: "Escolha o endereço da sua página", name: "Como sua página deve chamar você?", about: "Diga uma frase sobre você",
      photo: "Adicione uma foto para sua página", colours: "Escolha as cores da sua página", "take-down": "Tirar sua página do ar?",
    },
    address: (handle: string) => `ruken.io/@${handle}`,
    fanLink: "Seu link Traga um fã muda junto com seu endereço. O link antigo para de funcionar e, se outra pessoa pegar seu endereço antigo, ele conta para ela. Por isso, compartilhe seu link novo.",
    photo: "Escolher uma foto", another: "Escolher outra foto", original: "Ruken", theme: (id: number) => `Wada ${id}`,
    previous: "Cores anteriores", more: "Mais cores",
    range: (from: number, to: number, total: number) => `${from}–${to} de ${total}`,
    add: "Adicionar um link", change: "Mudar", hide: "Esconder", show: "Mostrar", up: "Para cima", down: "Para baixo", remove: "Remover",
    what: "O que o link deve dizer?", where: "Para onde ele vai?", label: "Nome do link", kind: "Tipo de link",
    kinds: { link: "Um link", game_elsewhere: "Um jogo em outro lugar", social: "Um ícone pequeno, para YouTube, Discord e afins" },
    takeDown: "Tirar do ar", putBack: "Colocar de volta", unlisted: "Sua página está fora do ar.",
    confirm: (handle: string) => `Seus jogos continuam no ar. Digite @${handle} para tirar sua página do ar.`,
  },
  hid: {
    waits: { row: "Escondido até uma pessoa olhar", name: "Escondemos seu nome até uma pessoa olhar. Você já pode escolher um novo.", line: "Escondemos sua frase até uma pessoa olhar. Você já pode escrever uma nova." },
    down: { row: "Tirado do ar", name: "Tiramos seu nome do ar. Você já pode escolher um novo.", line: "Tiramos sua frase do ar. Você já pode escrever uma nova." },
  },
  checks: {
    held: "Em análise", note: "Os jogadores só vão ver depois que uma pessoa olhar. Você já pode escolher outro arquivo.",
    refused: { photo: "Não pudemos usar sua nova imagem", banner: "Não pudemos usar seu novo banner" },
    keeps: { photo: "Sua imagem antiga continua.", banner: "Seu banner antigo continua." },
    another: { photo: "Escolher outra imagem", banner: "Escolher outro banner" },
    link: "Não pudemos usar este link",
    linkReasons: {
      sexual: "Ele leva a nudez ou sexo.", violence: "Ele leva a algo violento demais.", hateful: "Ele leva a algo ofensivo ou de ódio.",
      copied: "Ele finge ser de outra pessoa.", unsafe: "Esse site não é seguro.", scam: "É golpe ou pede senhas.",
      other: "Ele leva a algo que não permitimos.",
    },
    // A photo or picture (feminine) or a banner (masculine).
    pictureReasons: {
      sexual: "Mostrava nudez ou sexo.", violence: "Tinha violência demais.", hateful: "Tinha algo ofensivo ou de ódio.",
      copied: "Era de outra pessoa.", unsafe: "Não era seguro para os jogadores.", scam: "Parecia golpe.",
      other: "Mostrava algo que não permitimos.",
    },
  },
  takenDown: {
    title: "O Ruken tirou sua página do ar", line: "Ninguém mais pode ver sua página.",
    reasons: {
      sexual: "Ela não era adequada para crianças.", hateful: "Ela era ofensiva ou de ódio.", copied: "Ela fingia ser de outra pessoa.",
      scam: "Um link levava a um lugar perigoso.", other: "Ela tinha algo que não permitimos.",
    },
  },
  pageReport: {
    title: "Denunciar esta página", withdraw: "Retirar", change: "Mudar denúncia",
    reasons: { sexual: "Não é adequada para crianças", hateful: "É ofensiva ou de ódio",
      copied: "Finge ser de outra pessoa", scam: "Um link leva a um lugar perigoso" },
    failed: "Sua denúncia não carregou.", kept: "Não conseguimos retirar sua denúncia.",
  },
} satisfies ProfileWords;
