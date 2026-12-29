import type { EditionWords } from "./shape.ts";

export const words = {
  /** On the game's page. */
  pick: {
    title: "Qual versão?", everyone: "Para todo mundo", usual: "A de sempre", line: (game: string) => `${game} como a maioria das pessoas joga.`, play: "Jogar",
  },
  card: {
    title: "Versões para os jogadores escolherem", everyone: "Para todo mundo", these: "Estes arquivos", its: "Arquivos próprios", noFiles: "Nenhum arquivo ainda",
    from: (branch: string) => `branch ${branch}`, main: "branch principal", adults: "só para adultos", all: "para todo mundo",
    ages: (name: string) => `${name}: respostas de idade próprias`, must: "O resultado precisa ser 18+", says: (age: string) => `O resultado é ${age}`,
    answer: "Responder", change: "Mudar", changeOf: (name: string) => `Mudar ${name}`, add: "Adicionar uma versão",
    line: "Adicione quantas quiser, cada uma com seu nome e seus arquivos. Os jogadores escolhem qual jogar. Uma versão para adultos só aparece para " +
      "quem já comprovou a idade, e só um autor com 18 anos ou mais pode enviar uma. Nossa equipe olha cada uma antes que ela vá ao ar. " +
      "Os clipes e as imagens são os mesmos para todas, então mantenha-os adequados para todo mundo.",
    failed: "Suas outras versões não carregaram. Tente de novo em um minuto.",
  },
  add: {
    title: "Adicionar uma versão", name: "Como ela se chama?", nameHint: "Exemplo: Versão sem censura.",
    line: "O que muda, em poucas palavras?", lineHint: "Os jogadores leem isto na hora de escolher. Exemplo: Mais sangue e chefões mais assustadores.",
    who: "Para quem ela é?", everyone: "Todo mundo", everyoneLine: "Pode escolher quem tem a idade que suas respostas permitem.",
    adults: "Só adultos", adultsLine: "Só quem comprovou ter 18 anos ou mais vê esta versão.",
    young: "Só um autor com 18 anos ou mais pode adicionar uma para adultos.", go: "Adicionar",
  },
  page: {
    words: "Nome e texto", files: "Os arquivos dela", filesNone: "Escolha de onde vêm os arquivos dela.", get: "Buscar estes arquivos", getting: "Buscando…", got: "Temos os arquivos dela.",
    ages: "O que tem nela", agesNone: "Conte o que tem nela, e calculamos a idade.", save: "Salvar", saved: "Salvo.",
    send: "Enviar para análise", sending: "Enviando…", again: "Enviar de novo", play: "Experimentar",
    left: "Antes de enviar", needs: { files: "Adicione os arquivos dela.", ages: "Diga o que tem nela.", live: "Primeiro, coloque seu jogo no Ruken." },
    waiting: "Nossa equipe está olhando", waitingLine: "Nossa equipe olha cada versão antes que ela vá ao ar. Se você mudá-la agora, envie de novo.",
    waitingAdults: "Nossa equipe olha cada versão 18+ antes que ela vá ao ar. Só adultos que comprovaram a idade recebem esta.",
    live: "No ar", liveLine: "Os jogadores já podem escolhê-la.", newer: "Você mudou esta versão. Os jogadores ficam com a que têm até você enviar e nós dizermos sim.",
    draft: "Ainda não enviada", sentBack: "Devolvida", sent: (days: string) => `Enviada ${days}`, since: (days: string) => `Os jogadores receberam ${days}`,
    off: "Excluir", ask: (name: string) => `Excluir ${name}?`, askLine: "Os arquivos dela são excluídos, e ninguém mais pode jogá-la. Não dá para desfazer.",
    keep: "Manter", failed: "Não salvou. Tente de novo.", back: "Versões", from: (where: string) => `de ${where}`,
  },
  wrong: {
    name: "Digite um nome de 3 a 40 caracteres.", same: "Você já tem uma versão com esse nome. Escolha outro.",
    line: "Diga o que muda, em até 60 caracteres.", who: "Diga para quem ela é.",
    fixed: "Os jogadores já têm esta versão, então o público dela não muda. Em vez disso, adicione outra versão.",
    adult: "Só um autor com 18 anos ou mais pode ter uma versão para adultos.",
    young: "Esta versão é para adultos, então o resultado precisa ser 18+. O seu deu uma idade menor. Faça dela uma versão para todo mundo ou mude suas respostas.",
    old: "O resultado é 18+, e esta versão é para todo mundo. Em vez disso, adicione uma para adultos.",
    files: "Primeiro, adicione os arquivos dela.", ages: "Primeiro, diga o que tem nela.", live: "Você pode enviá-la quando seu jogo estiver no Ruken.",
    sites: "Os sites que seu jogo usa mudaram. Busque os arquivos desta versão de novo e envie.",
    nothing: "Os jogadores já têm isto. Mude alguma coisa primeiro.", missing: "Não encontramos essa versão.", many: "Você já tem 20 versões. Exclua uma primeiro.",
    invalid: "Não deu certo. Tente de novo.",
  },
} satisfies EditionWords;
