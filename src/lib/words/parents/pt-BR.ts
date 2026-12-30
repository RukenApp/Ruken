import { countsIn } from "../counts.ts";
import type { ParentsWords } from "./shape.ts";

const n = countsIn("pt-BR");

export const words = {
  from: " · o link que mandamos",
  ask: (name: string) => `O Ruken pode aprender de quais jogos ${name} gosta?`,
  about: (name: string, age: number | null) =>
    `${name}${age === null ? "" : `, ${n(age, { one: "# ano", other: "# anos" })},`} fez este pedido a você. O Ruken é um lugar para ver clipes curtos de jogos e jogar jogos pequenos no navegador.`,
  ifYes: "Se você disser sim",
  ifNo: "Se você disser não",
  learn: (name: string) => `O Ruken aprende de quais jogos ${name} gosta e mostra mais jogos parecidos.`,
  same: (name: string) => `${name} ainda pode assistir e jogar, e vê os mesmos jogos que todo mundo.`,
  note: "Se você disser sim, pode mudar para não com este mesmo link.",
  yes: "Sim, tudo bem",
  no: "Prefiro que não",
  said: (date: string) => `Você disse sim em ${date}.`,
  change: "Mudar para não",
  thanksYes: "Obrigado, você disse sim",
  thanksNo: "Obrigado, você disse não",
  yesDone: (name: string) =>
    `Agora o Ruken pode aprender de quais jogos ${name} gosta. Você pode fechar esta página. Para mudar sua resposta, abra o mesmo link de novo.`,
  held: "Guardamos seu sim. Você pode fechar esta página. Para mudar sua resposta, abra o mesmo link de novo.",
  noDone: (name: string) =>
    `${name} ainda pode assistir e jogar, e vê os mesmos jogos que todo mundo. Você pode fechar esta página.`,
  gone: "Este link não funciona mais",
  ended:
    "O adolescente pode ter mandado um link mais novo, excluído a conta ou feito 18 anos. Você pode fechar esta página.",
  failed: "Não deu certo. Confira o Wi-Fi ou os dados móveis e tente de novo.",
} satisfies ParentsWords;
