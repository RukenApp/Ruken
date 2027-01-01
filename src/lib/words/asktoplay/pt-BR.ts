import type { AskToPlayWords } from "./shape.ts";

export const words = {
  ask: "Pedir para testar",
  asked: "Você pediu para testar",
  tell: "Vamos avisar se escolherem você.",
  stop: "Retirar pedido",
  question: "Retirar o pedido para testar?",
  keep: "Manter o pedido",
  again: (maker: string) => `${maker} não vai mais ver seu pedido. Você pode pedir de novo depois.`,
  picked: "Você está no teste",
  free: "Grátis até o Ruken abrir.",
  early: (maker: string) => `${maker} escolheu você. Jogue antes de todo mundo.`,
  leave: "Sair do teste",
  leaving: "Sair do teste?",
  stay: "Continuar no teste",
  later: (name: string) => `Você ainda pode jogar ${name} quando sair.`,
  declined: "Desta vez, não",
  other: (maker: string) => `${maker} escolheu outros testadores. Você pode jogar quando o jogo sair.`,
  soon: (day: string) => `Sai em ${day}`,
} satisfies AskToPlayWords;
