import type { MessageWords } from "./shape.ts";

// Each is said in the language of the person it goes to. Portuguese needs letters that plain GSM-7 lacks, so a text may take two.
export const words = {
  locale: "pt-BR",
  letIn: {
    subject: "Você já pode entrar",
    button: "Entrar",
    body: (site: string) => `Ruken: você já pode entrar. Faça login e comece a jogar: ${site}/sign-in`,
  },
  already: {
    subject: "Você já tem uma conta no Ruken",
    button: "Entrar",
    body: (site: string) => `Ruken: você já tem uma conta no Ruken. Entre ou redefina sua senha: ${site}/sign-in`,
  },
  passwordChanged: {
    subject: "Sua senha do Ruken mudou",
    button: "Escolher uma senha nova",
    body: (site: string) =>
      `Ruken: sua senha mudou e desconectamos sua conta de todos os aparelhos. Foi outra pessoa? Escolha uma nova: ${site}/forgot-password`,
  },
  newSignIn: {
    subject: "Novo login no seu Ruken",
    button: "Escolher uma senha nova",
    device: { phone: "Celular", tablet: "Tablet", computer: "Computador" },
    body: (site: string, where: string) =>
      `Ruken: novo login na sua conta (${where}). Não foi você? Escolha uma senha nova: ${site}/forgot-password`,
  },
  signInPaused: {
    subject: "O login no Ruken está pausado",
    button: "Escolher uma senha nova",
    body: (site: string) =>
      `Ruken: muitas senhas erradas. Login pausado por uma hora. Foi outra pessoa? Escolha uma senha nova: ${site}/forgot-password`,
  },
  phoneChanged: {
    subject: "Seu número de celular no Ruken mudou",
    body: (site: string) => `Seu número de celular no Ruken mudou. Se não foi você, visite ${site} para pedir ajuda.`,
  },
  emailChanged: {
    subject: "Seu e-mail no Ruken mudou",
    body: (site: string) => `Seu e-mail no Ruken mudou. Se não foi você, visite ${site} para pedir ajuda.`,
  },
  /** `name` is the teen's first name as they typed it. */
  parent: {
    button: "Responder",
    subject: (name: string) => `${name} pediu sua resposta sobre o Ruken`,
    body: (name: string, link: string) =>
      `${name}, adolescente da sua família, pediu um feed do Ruken que aprende os gostos de quem usa. Diga sim ou não: ${link}`,
  },
  /** The code by email. By text it is in Twilio's own words. */
  code: {
    subject: "Seu código do Ruken",
    body: (code: string) =>
      `Seu código do Ruken é ${code}. Ele confirma que é você e vale por 10 minutos. Não passe esse código para ninguém. Se você não pediu o código, não precisa fazer nada.`,
  },
  /** STOP is what Twilio listens for, in every language. */
  texts: {
    playtest: (game: string, link: string) => `Ruken: você está no teste de ${game}. ${link} Responda STOP para parar.`,
    extra: (maker: string, extra: string, game: string, link: string) =>
      `Ruken: ${maker} adicionou ${extra} a ${game}. ${link} Responda STOP para parar.`,
    wishlist: (game: string, link: string) =>
      `Ruken: ${game}, da sua lista de desejos, já saiu. ${link} Responda STOP para parar.`,
    answer: (link: string) => `Ruken: uma pessoa do Ruken respondeu a você. ${link} Responda STOP para parar.`,
  },
} satisfies MessageWords;
