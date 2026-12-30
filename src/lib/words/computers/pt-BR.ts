import { countsIn } from "../counts.ts";
import type { ComputersWords } from "./shape.ts";

const n = countsIn("pt-BR");

export const words = {
  defaultName: "Um computador",
  somewhere: "um lugar que não sabemos dizer",
  warning: (here: string) => `Você está em ${here}. Se você não acabou de digitar npx @ruken/cli sign-in, aperte Não.`,
  title: "Deixar este computador usar sua conta do Ruken?",
  type: "Deixar um computador usar sua conta do Ruken?",
  instructions: "Digite npx @ruken/cli sign-in no seu computador. Ele mostra um código. Digite esse código aqui.",
  code: "Seu código",
  named: (name: string) => `O nome dele é: ${name}`,
  from: (place: string, seconds: number) =>
    `Pedido feito de ${place}, há ${seconds < 60 ? n(seconds, { one: "# segundo", other: "# segundos" }) : n(Math.floor(seconds / 60), { one: "# minuto", other: "# minutos" })}.`,
  caution: "Só aperte Sim se foi você que acabou de digitar npx @ruken/cli sign-in.",
  yes: "Sim",
  no: "Não",
  done: "Você pode fechar esta página e voltar ao terminal.",
  see: "Ver seus computadores",
  refused: "Sem problema",
  stopped: "Esse computador não pode usar sua conta do Ruken.",
  back: "Voltar à sua conta",
  problem: {
    wrong: "Esse código não está certo. Rode npx @ruken/cli sign-in de novo.",
    ran_out: "Esse código venceu. Rode npx @ruken/cli sign-in de novo.",
    answered: "Esse código já foi respondido. Rode npx @ruken/cli sign-in de novo.",
    too_many_wrong: "Muitos códigos errados. Espere 10 minutos e tente de novo.",
    too_many_computers: "Você tem 20 computadores. Remova um primeiro.",
    too_many_keys: "Você tem 20 chaves. Remova uma primeiro.",
    no_role: "Você não pode mais dar essa permissão. Escolha de novo o que ele pode fazer.",
    limited: "Muitas tentativas. Espere um tempo e tente de novo.",
  },
} satisfies ComputersWords;
