import { countsIn } from "../counts.ts";
import type { ChangesWords } from "./shape.ts";

const n = countsIn("pt-BR");
const who = (name: string | null) => name ?? "Alguém";

export const words = {
  locale: "pt-BR",
  /** Who changed it. Null is someone who left the team. */
  title: {
    page: (name: string | null, game: string) => `${who(name)} mudou a página de ${game}`,
    first: (name: string | null, game: string) => `${who(name)} quer enviar ${game} para análise`,
    /** Nobody asked, or an Owner sent it back already. */
    new: (game: string) => `Novidades em ${game}`,
    award: (name: string | null, award: string, game: string) => `${who(name)} escreveu "${award}" para ${game}`,
    language: (name: string | null, language: string, game: string) => `${who(name)} adicionou ${language} a ${game}`,
  },
  needs: "Precisa da sua aprovação antes da nossa análise.",
  needsLine: "Precisa da aprovação de um admin da equipe antes da nossa análise",
  look: "Dar uma olhada",
  page: {
    lede: "Confira tudo. Quando você disser sim, fazemos a análise antes que os jogadores vejam.",
    back: "Seus jogos",
    yes: "Sim, enviar para análise",
    busy: "Enviando",
    no: (name: string | null) => (name === null ? "Devolver" : `Devolver a ${name}`),
    before: "antes",
    nothing: "antes (nada foi tirado)",
    change: (name: string | null) => (name === null ? "a mudança" : `a mudança de ${name}`),
    empty: "Nada ainda",
    pictures: (count: number) => n(count, { one: "# imagem nova", other: "# imagens novas" }),
    clips: (count: number) => n(count, { one: "# clipe novo", other: "# clipes novos" }),
    allPictures: "Imagens",
    allClips: "Clipes",
    noPicture: "Sem imagem agora",
    tells: "Seus seguidores ficam sabendo quando ela sair.",
    files: "Novos arquivos do jogo",
    clip: (number: number) => `Clipe ${number}`,
    see: (number: number) => `Imagem ${number}`,
    banner: "Imagem do banner",
    colours: "Cores e fonte do título",
    post: (title: string) => `Atualização: ${title}`,
    getting: "Este clipe ainda não está pronto para assistir.",
    deal: "Primeiro, aceite o acordo do autor",
    failed: "Não deu certo. Confira o Wi-Fi ou os dados móveis e tente de novo.",
  },
  sendBack: {
    title: (name: string | null) => (name === null ? "Devolver?" : `Devolver a ${name}?`),
    line: (name: string | null) =>
      name === null
        ? "Diga o que mudar. Sua equipe vê isso no jogo."
        : `Conte a ${name} o que mudar. ${name} vê isso na caixa de entrada do Estúdio.`,
    label: "O que deve mudar?",
    letters: (used: number, most: number) => `${used} de ${most} caracteres`,
    yes: "Devolver",
    busy: "Enviando",
    done: (name: string | null) =>
      name === null ? "Devolvido." : `Devolvido a ${name}. ${name} vê o motivo na caixa de entrada do Estúdio.`,
    /** In a team that sends no notes: for the Owner, and what whoever asked reads in place of one. */
    quiet: "As notas estão desativadas nesta equipe. Diga diretamente à pessoa o que mudar.",
    instead: "As notas estão desativadas nesta equipe. Pergunte a um admin da equipe o que mudar.",
  },
  sent: "Enviado para análise. Vamos avisar na sua caixa de entrada do Estúdio.",
  /** For whoever changed it, on the game. */
  mine: {
    ask: "Pedir aprovação a um admin",
    again: "Pedir de novo",
    asked: "Aguardando a aprovação de um admin da equipe. Você ainda pode mudar.",
    unasked: "Os jogadores ainda veem a versão antiga. Peça a um admin quando terminar.",
    by: (name: string) => `Alterado por ${name}`,
    back: (name: string | null) => (name === null ? "Um admin devolveu" : `${name} devolveu`),
    files: "Um admin adiciona os arquivos do jogo e os sites que ele usa.",
    checking: "O Ruken está analisando agora. Você pode mudar de novo depois disso.",
    draftAsked: "Aguardando a aprovação de um admin da equipe",
    awardAsked: "Aguardando a aprovação de um admin da equipe. Você ainda pode mudar.",
    up: "Um admin pode tirar o que os jogadores já veem.",
    unsent: "Salvo. Fica junto com as outras mudanças. Envie-as pela tela do próprio jogo no Estúdio.",
    saved: "Salvo. Peça a aprovação de um admin da equipe na tela do próprio jogo no Estúdio.",
  },
  /** `what` is one of the three after it, all feminine, each with its article. */
  inbox: {
    back: (name: string | null, what: string) =>
      name === null ? `${what[0]!.toUpperCase()}${what.slice(1)} foi devolvida` : `${name} devolveu ${what}`,
    page: (game: string) => `a página de ${game}`,
    award: (award: string) => `a conquista "${award}"`,
    language: (language: string, game: string) => `a tradução de ${game} (${language})`,
  },
  yourGames:
    "Você pode editar aqui: muda páginas dos jogos, clipes, atualizações, conquistas, idiomas e conversas, e um admin aprova cada mudança. Só um admin adiciona um jogo.",
  wrong: {
    owner: "Só um admin pode fazer isso.",
    checking: "O Ruken está analisando agora. Você pode mudar de novo depois disso.",
    up: "Os jogadores já veem isso. Peça a um admin para tirar.",
    changed: "Mudou enquanto você olhava. Olhe de novo.",
    why: "Diga o que deve mudar.",
    long: "Use no máximo 300 caracteres.",
    gone: "Nada aqui precisa da aprovação de um admin da equipe agora.",
    off: "Um admin tirou este jogo do Ruken, então só um admin pode mudá-lo agora.",
    left: "Você não pode mais mudar este jogo.",
    award: "Veja o que ela diz no Estúdio e envie de lá.",
    look: "Outra pessoa da sua equipe também mudou este jogo. Veja o que há de novo no jogo no Estúdio e envie de lá.",
  },
  cli: {
    ok: (game: string) => `${game} foi enviado para análise.`,
    back: "Devolvido.",
    none: "Nada neste estúdio precisa da aprovação de um admin da equipe.",
    ownStudio:
      "Você está trabalhando no seu próprio estúdio, então nada lá precisa da aprovação de um admin da equipe.",
  },
} satisfies ChangesWords;
