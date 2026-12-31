import type { LockedWords } from "./shape.ts";

export const words = {
  locale: "es",
  title: "Por ahora, Ruken es para mayores de 18",
  kept: "Tu cuenta está bloqueada, no eliminada. Todo lo que tiene se queda ahí.",
  /** `day` is their 18th birthday. */
  opens: (day: string) => `Se vuelve a abrir sola el ${day}, cuando cumplas 18 años.`,
  download: "Descargar mis datos",
} satisfies LockedWords;
