import type { EmailWords } from "./shape.ts";

export const words = {
  wrong: "Esse e-mail não parece certo. Confira e tente de novo.",
  way: "Celular ou e-mail",
  ways: { phone: "Celular", email: "E-mail" },
  live: "Onde você mora",
  changeCountry: "Mudar país",
  noTexts: (country: string) => `Ainda não mandamos SMS para este país: ${country}.`,
  emailOnly: "Só e-mail",
  texts: "Os SMS muitas vezes não chegam na China.",
  useEmail: "Usar e-mail",
  byPhone: "Criei a conta com um número de celular",
  phoneWrong:
    "Essa senha não confere. Tente de novo. Esqueceu? Por enquanto não podemos enviar códigos por SMS, então use o e-mail que você adicionou.",
  /** The getting-in cards for someone who picked Email. What isn't here reads the same. */
  gettingIn: {
    title: { code: "Digite o código que mandamos por e-mail", parentsent: "Mandamos um e-mail ao seu responsável" },
    phoneHint: "Seu e-mail",
    text: "Receber código por e-mail",
    texting: "Enviando e-mail",
    hint: (age: number) => `Vamos mandar um código por e-mail. Você precisa ter ${age} anos ou mais.`,
    sent: (email: string) => `Enviamos 6 números para ${email}. Não chegou? Olhe no spam ou no lixo eletrônico.`,
    sentIf: (email: string) =>
      `Se uma conta do Ruken usa ${email}, enviamos 6 números para lá. Não chegou? Olhe no spam ou no lixo eletrônico, ou tente outro e-mail.`,
    resentIf: "Se uma conta usa esse e-mail, enviamos um código novo. Use o e-mail mais recente.",
    taken: "Este e-mail já tem uma conta.",
    nophone: "Nenhuma conta usa este e-mail ainda. Confira o e-mail ou crie uma conta.",
    locked:
      "Muitas tentativas erradas. Para proteger sua conta, vamos mandar um código por e-mail e você escolhe uma senha nova.",
    guessed: "Confira onde você mora. Corrija se estiver errado.",
    parentPhone: "E-mail do seu responsável",
    own: "Esse é o seu e-mail. Digite o e-mail do seu responsável.",
    parentFailed: "Não conseguimos mandar e-mail para esse endereço. Confira e tente de novo.",
    parent: "Enviar e-mail ao responsável",
    parentTexting: "Enviando e-mail ao responsável",
    wait: (email: string) => `Vamos mandar um e-mail para ${email} quando o Ruken abrir no seu país.`,
  },
  /** The same, for a code that was emailed. */
  code: {
    label: "O código do e-mail",
    wrong: "Esse código não confere. Veja o e-mail e tente de novo.",
    resent: "Enviamos um código novo. Use o e-mail mais recente.",
    changeNumber: "Mudar e-mail",
  },
  settings: {
    why: "Para que ninguém mais possa adicionar um e-mail.",
    whyNow: "De agora em diante, você entra no Ruken com seu e-mail. Digite sua senha e depois adicione seu e-mail.",
    whyChange: "Para que ninguém mais possa mudar seu e-mail.",
    none: "Adicione seu e-mail e depois entre com ele.",
    now: (email: string) => `Seu e-mail atual é ${email}. Digite o novo.`,
    field: "Seu e-mail",
    check: "Vamos mandar um código por e-mail para conferir se é seu.",
    used: "Alguém já usa esse e-mail no Ruken. Digite outro.",
    added: "E-mail adicionado",
    changed: "E-mail alterado",
    changedLine: (email: string) =>
      `De agora em diante, entre com ${email}. Também avisamos o e-mail antigo da mudança.`,
    forgot: (email: string) => `Vamos mandar um código por e-mail para ${email}. Depois você escolhe uma senha nova.`,
    sent: (email: string) => `Enviamos 6 números para ${email}. Não chegou? Olhe no spam ou no lixo eletrônico.`,
    noPhone: "Adicione seu número de celular e depois entre com o celular ou o e-mail.",
    whyNoPhone: "Para que ninguém mais possa adicionar um número de celular.",
    addedPhone: "Número de celular adicionado",
    addedLine: {
      phone: (email: string) => `Agora você pode entrar com ${email}.`,
      email: (phone: string) => `Agora você pode entrar com seu e-mail ou com ${phone}.`,
    },
  },
} satisfies EmailWords;
