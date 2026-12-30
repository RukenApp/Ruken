import { countsIn } from "../counts.ts";
import type { ParentsWords } from "./shape.ts";

const counts = countsIn("es");

export const words = {
  from: " · el enlace que enviamos",
  ask: (name: string) => `¿Puede Ruken aprender qué juegos le gustan a ${name}?`,
  about: (name: string, age: number | null) =>
    `${name} ${age === null ? "" : `tiene ${counts(age, { one: "# año", other: "# años" })} y `}te lo pide. Ruken es un lugar para ver clips cortos de juegos y jugar juegos pequeños en el navegador.`,
  ifYes: "Si dices que sí",
  ifNo: "Si dices que no",
  learn: (name: string) => `Ruken aprende qué juegos le gustan a ${name} y le muestra más juegos parecidos.`,
  same: (name: string) => `${name} podrá seguir viendo clips y jugando. Verá los mismos juegos que todo el mundo.`,
  note: "Si dices que sí, puedes cambiarlo a no con este mismo enlace.",
  yes: "Sí, está bien",
  no: "No, gracias",
  said: (date: string) => `Dijiste que sí el ${date}.`,
  change: "Cambiar a no",
  thanksYes: "Gracias, dijiste que sí",
  thanksNo: "Gracias, dijiste que no",
  yesDone: (name: string) =>
    `Ahora Ruken puede aprender qué juegos le gustan a ${name}. Puedes cerrar esta página. Para cambiar tu respuesta, abre el mismo enlace otra vez.`,
  held: "Guardamos tu respuesta: sí. Puedes cerrar esta página. Para cambiar tu respuesta, abre el mismo enlace otra vez.",
  noDone: (name: string) =>
    `${name} puede seguir viendo clips y jugando, y ve los mismos juegos que todo el mundo. Puedes cerrar esta página.`,
  gone: "Este enlace ya no funciona",
  ended:
    "Puede que tu hijo o hija te haya enviado un enlace más nuevo, haya eliminado su cuenta o haya cumplido 18 años. Puedes cerrar esta página.",
  failed: "No se pudo enviar. Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.",
} satisfies ParentsWords;
