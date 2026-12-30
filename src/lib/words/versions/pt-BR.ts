import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { VersionWords } from "./shape.ts";

const n = countsIn("pt-BR");
const connection = "Confira o Wi-Fi ou os dados móveis e tente de novo.";
const didntSend = "Não foi enviado. " + connection;
const span = (days: number) =>
  days < 7
    ? n(days, { one: "# dia", other: "# dias" })
    : days < 30
      ? n(Math.floor(days / 7), { one: "# semana", other: "# semanas" })
      : days < 365
        ? n(Math.floor(days / 30), { one: "# mês", other: "# meses" })
        : n(Math.floor(days / 365), { one: "# ano", other: "# anos" });
const ago = (days: number) => (days < 1 ? "hoje" : "há " + span(days));

export const words = {
  ago,
  zip: {
    computer: "No meu computador",
    hint: "Solte aqui um .zip com um index.html dentro.",
    limit: "Até 500 MB. O jogo precisa abrir em um navegador.",
    pick: "Escolher um .zip",
    drop: "ou solte aqui",
    sending: (name: string) => `Enviando ${name}`,
    progress: (sent: string, all: string) => `${sent} de ${all}`,
    opening: "Abrindo…",
    stop: "Parar",
    done: "Enviado. O jogo abre.",
    change: "Mudar",
    another: "Escolher outro",
    retry: "Tentar de novo",
    failed: "Não foi enviado",
    failedLine: connection,
    big: (size: string) => `Ele tem ${size}`,
    bigLine: "Os jogos podem ter até 500 MB. Deixe-o menor e escolha de novo.",
    refused: "Não podemos usar este .zip",
    noIndex: "Não há um index.html nele. Coloque o index.html na pasta principal do .zip e escolha-o de novo.",
    notZip: "Escolha um arquivo que termine em .zip.",
    broken: "Não conseguimos abrir esse .zip. Crie o arquivo de novo e escolha-o outra vez.",
    locked: "Esse .zip tem senha. Crie um sem senha e escolha de novo.",
    link: (path: string) =>
      `${path} é um link para outro arquivo. Coloque o próprio arquivo no .zip e escolha-o de novo.`,
    lfs: (path: string) =>
      `${path} está guardado com Git LFS, então o próprio arquivo não está no .zip. Coloque o arquivo nele e escolha de novo.`,
    expired: "O envio demorou demais. Escolha o .zip de novo.",
  },
  send: {
    title: "Nova versão",
    line: "Envie seus arquivos mais recentes. Os jogadores ficam com a versão que têm até analisarmos a nova.",
    have: "Os jogadores têm",
    newest: (label: string) => `O mais recente no GitHub, vira ${label}`,
    ago: agoIn("pt-BR", "agora mesmo"),
    noGit: (label: string) =>
      `Nenhum GitHub conectado. Solte aqui um .zip com um index.html dentro. Ele vira ${label}.`,
    git: "O GitHub não está respondendo agora. Mesmo assim, você pode enviar seus arquivos mais recentes.",
    post: "Publicar em Novidades",
    postLine: "Quando ela sair, a página do jogo vai dizer:",
    change: "Mudar o texto",
    postTitle: "Título",
    body: "Novidades",
    letters: (used: number, of: number) => `${used} de ${of} caracteres.`,
    send: "Enviar para análise",
    sending: "Enviando…",
    retry: "Tentar de novo",
    failed: didntSend,
    needZip: "Primeiro, escolha o .zip com seus arquivos mais recentes.",
  },
  list: {
    title: "Versões",
    line: "Todas as versões que você enviou. Experimente uma, envie outra ou volte a uma antiga com um toque.",
    send: "Enviar a mais recente",
    tile: (label: string) => `Os jogadores têm ${label}`,
    tileNone: "Envie uma nova ou volte atrás",
    named: (label: string, name: string) => `${label} · "${name}"`,
    first: (label: string) => `${label} · Primeira versão`,
    live: "No ar",
    waiting: "Aguardando análise",
    waits: (days: number) => `Enviada ${ago(days)} · aguardando análise`,
    has: (days: number, size: string) =>
      days < 1 ? `Os jogadores têm esta · desde hoje · ${size}` : `Os jogadores têm esta há ${span(days)} · ${size}`,
    before: (days: number, size: string) => `${days < 1 ? "Hoje" : `Há ${span(days)}`} · ${size}`,
    unused: (days: number, size: string) => `Enviada ${ago(days)} · os jogadores nunca a tiveram · ${size}`,
    sentBack: (days: number) => `Devolvida ${ago(days)}`,
    again: "Enviar de novo",
    try: "Experimentar",
    back: "Voltar para esta",
    forward: "Avançar para esta",
    one: "Quando você enviar uma versão nova, a antiga aparece aqui para você poder voltar a ela.",
    note: "O progresso salvo continua funcionando quando você volta. Cada versão fica guardada por um ano.",
    askBack: (label: string) => `Voltar para ${label}?`,
    askForward: (label: string) => `Avançar para ${label}?`,
    ask: (label: string, from: string, back: boolean) =>
      `Os jogadores recebem ${label} na hora. Ela já foi analisada, então não espera por nós. Você pode ${back ? "avançar" : "voltar"} para ${from} de novo quando quiser.`,
    yesBack: (label: string) => `Voltar para ${label}`,
    yesForward: (label: string) => `Avançar para ${label}`,
    keep: (label: string) => `Manter ${label}`,
    now: (label: string) => `Os jogadores têm ${label} de novo.`,
    failedBack: (label: string) => `Não voltou. Os jogadores continuam com ${label}.`,
    failedForward: (label: string) => `Não avançou. Os jogadores continuam com ${label}.`,
  },
  notReady:
    "Os jogadores não podem ter essa versão de novo sem uma análise. Envie os arquivos dela como uma versão nova.",
} satisfies VersionWords;
