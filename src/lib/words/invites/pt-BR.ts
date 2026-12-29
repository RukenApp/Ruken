import type { InviteWords } from "./shape.ts";

export const words: InviteWords = {
  beta: "Beta privado",
  only: "Por enquanto, o Ruken é só para convidados.", sent: "Tem um convite? Abra o link que você recebeu.",
  join: "Entrar na lista de espera", make: "Primeira vez aqui? Entre na lista de espera",
  signUp: {
    invited: "Você recebeu um convite para o Ruken", line: "Cadastre-se e avisaremos quando você puder entrar.",
    old: "Este convite não funciona mais. Cadastre-se para entrar na lista de espera e avisaremos quando você puder entrar.",
    nophone: { phone: "Nenhuma conta usa este número ainda. Confira o número ou entre na lista de espera.", email: "Nenhuma conta usa este e-mail ainda. Confira o e-mail ou entre na lista de espera." },
  },
  waiting: {
    title: "Você está na lista de espera", thanks: (name: string) => `Valeu, ${name}!`, few: "Estamos liberando a entrada aos poucos.",
    phone: "Volte e entre quando quiser para ver se já foi liberado.", email: "Vamos mandar um e-mail quando você puder entrar.",
    still: "Você ainda pode ver todos os clipes.", now: "Tem um convite? Abra o link que você recebeu e entre na hora.",
  },
  home: {
    title: "Só para convidados, por enquanto", line: "Primeiro estamos testando o Ruken com um grupo pequeno.",
    terms: "Entre para jogar. Por enquanto, o Ruken é só para convidados, e é grátis até o lançamento.",
    cost: { when: "Agora, no beta privado", line: "Todos os jogos, assim que você entrar." },
  },
};
