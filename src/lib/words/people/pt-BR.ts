import { countsIn } from "../counts.ts";
import type { PeopleWordsShape } from "./shape.ts";

const n = countsIn("pt-BR");
const retry = "Tentar de novo";
const connection = "Confira o Wi‑Fi ou os dados móveis e tente de novo.";
const restrictLine = "Só essa pessoa vê as respostas que ela manda para você.";

export const words = {
  locale: "pt-BR",
  menu: {
    more: "Mais", signIn: "Entre primeiro", report: "Denunciar esta página",
    mute: "Silenciar", unmute: "Reativar", restrict: "Restringir", unrestrict: "Tirar restrição", block: "Bloquear", unblock: "Desbloquear",
    memberMute: "Esconde os reposts e as avaliações dessa pessoa. Ela não será avisada.",
    makerMute: "Esconde os clipes desse autor do seu feed. Os jogos que você tem continuam funcionando.",
    unrestrictLine: "Todo mundo volta a ver as respostas que essa pessoa manda para você.",
    restrictLine, memberBlock: "Essa pessoa não pode ver sua página nem encontrar você.",
    makerBlock: "Esconde os jogos desse autor e você deixa de segui-lo. Os jogos que você tem continuam funcionando.",
    muteToo: (name: string) => `Silenciar ${name} também`,
    mutedToo: (name: string) => `Você silenciou ${name} também.`,
    failed: "Não deu certo. " + connection, retry,
  },
  ask: {
    block: (name: string) => `Bloquear ${name}?`,
    blocking: "Bloqueando", blockLine: "Essa pessoa não pode ver sua página, encontrar você nem responder a você.",
    blockHint: "Ela não será avisada. Desbloqueie quando quiser em Ajustes, Pessoas.",
    maker: "Os jogos dessa pessoa saem da Busca e do seu feed, e você deixa de segui-la. Os jogos e extras que você tem continuam funcionando na sua biblioteca.",
    restrict: (name: string) => `Restringir ${name}?`,
    restricting: "Restringindo",
    restrictLine: "Só essa pessoa vê as respostas que ela deixa nas suas avaliações e conversas. Você ainda pode ver a página dela. Ela não será avisada.",
    cancel: "Cancelar", retry,
  },
  toast: {
    undo: "Desfazer", muted: (name: string) => `Você silenciou ${name}.`,
    unmuted: "Os reposts e as avaliações dessa pessoa voltaram a aparecer.", makerUnmuted: "Os clipes desse autor voltaram a aparecer.",
    restricted: (name: string) => `Você restringiu ${name}. ${restrictLine}`,
    unrestricted: (name: string) => `Você tirou a restrição de ${name}.`,
    blocked: (name: string) => `Você bloqueou ${name}.`, unblocked: (name: string) => `Você desbloqueou ${name}`,
  },
  list: {
    title: "Pessoas", unmuted: (name: string) => `Você reativou ${name}`, blocked: "Bloqueadas", muted: "Silenciadas", restricted: "Restritas",
    count: (count: number) => count === 0 ? "Ninguém" : n(count, { one: "# pessoa", other: "# pessoas" }),
    empty: "Ninguém aqui", hint: "As pessoas que você bloqueia, silencia ou restringe aparecem aqui.",
    failed: "Esta lista não carregou", connection, retry, more: "Mostrar mais", loading: "Carregando",
  },
  friendsSee: {
    title: "O que os amigos veem", line: "Amigos são pessoas que você segue e que seguem você de volta. Elas veem isto na sua página.",
    playing: "O que estou jogando agora", played: "O que joguei", earned: "O que conquistei",
    hint: "Conquistas nos jogos", failed: "Não salvou. " + connection,
  },
  activity: {
    title: "O que os amigos veem", playing: "Jogando agora", played: "Jogou esta semana", earned: "Acabou de conquistar",
    award: (title: string, game: string) => `${title}, em ${game}`,
  },
  follows: {
    followers: (count: number) => n(count, { one: "Seguidor", other: "Seguidores" }), following: () => "Seguindo",
    counted: { followers: (shown: string, count: number) => `${shown} ${n(count, { one: "seguidor", other: "seguidores" })}`, following: (shown: string) => `${shown} seguindo` },
    search: "Buscar", follow: "Seguir", unfollow: "Deixar de seguir",
    noFollowers: "Nenhum seguidor ainda", followersHint: "Quem segue aparece aqui.",
    noFollowing: "Ainda não segue ninguém", followingHint: "Quem essa pessoa segue aparece aqui.",
    noMatch: "Nada encontrado", spelling: "Confira a escrita ou tente uma palavra mais curta.", everyone: "Mostrar todo mundo",
    failed: "Esta lista não carregou", moreFailed: "O resto não carregou", connection, retry, more: "Mostrar mais", loading: "Carregando",
  },
  video: {
    title: "Qualidade do vídeo", auto: "Automática", autoLine: "A melhor que sua conexão aguenta",
    save: "Economizar dados", saveLine: "Os clipes ficam menos nítidos e gastam menos dados",
    best: "Melhor", bestLine: "Os clipes mais nítidos, gasta mais dados",
    hint: "Para os clipes no feed e nas páginas dos jogos. Os jogos escolhem a deles.", device: "Neste aparelho",
  },
  page: {
    friends: "Só amigos podem ver mais.", private: "Só você pode ver sua página", publish: "Colocar minha página no ar",
    reposts: "Reposts", reviews: "Avaliações", reviewCount: (count: number) => n(count, { one: "Avaliação", other: "Avaliações" }), noReposts: "Nenhum repost ainda", repostsHint: "Os reposts aparecem aqui.",
    noReviews: "Nenhuma avaliação ainda", reviewsHint: "As avaliações aparecem aqui.", showAgain: "Mostrar de novo",
    failed: "Não carregou. " + connection, retry, back: "Voltar ao feed", more: "Mostrar mais",
  },
  search: { signIn: "Entre para encontrar pessoas.", games: (count: number) => n(count, { one: "# jogo", other: "# jogos" }) },
} satisfies PeopleWordsShape;
