import type { AskToPlayWords } from "./shape.ts";

export const words = {
  ask: "Pedir ser tester",
  asked: "Pediste ser tester",
  tell: "Te avisaremos si te eligen.",
  stop: "Retirar mi solicitud",
  question: "¿Retirar tu solicitud de tester?",
  keep: "Mantenerla",
  again: (maker: string) => `${maker} dejará de verla. Puedes volver a pedirlo más adelante.`,
  picked: "Ya estás en la prueba",
  free: "Gratis hasta que abra Ruken.",
  early: (maker: string) => `${maker} te eligió. Juégalo antes que nadie.`,
  leave: "Salir de la prueba",
  leaving: "¿Salir de la prueba?",
  stay: "Quedarme",
  later: (name: string) => `Podrás jugar ${name} de todos modos cuando salga.`,
  declined: "Esta vez no",
  other: (maker: string) => `${maker} eligió a otros testers. Podrás jugar cuando salga.`,
  soon: (day: string) => `Sale el ${day}`,
} satisfies AskToPlayWords;
