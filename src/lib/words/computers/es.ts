import { countsIn } from "../counts.ts";
import type { ComputersWords } from "./shape.ts";

const counts = countsIn("es");

export const words = {
  defaultName: "Una computadora",
  somewhere: "un lugar que no podemos identificar",
  warning: (here: string) => `Estás en ${here}. Si no acabas de escribir npx @ruken/cli sign-in, presiona No.`,
  title: "¿Dejar que esta computadora use tu cuenta de Ruken?",
  type: "¿Dejar que una computadora use tu cuenta de Ruken?",
  instructions: "Escribe npx @ruken/cli sign-in en tu computadora. Te muestra un código. Escribe ese código aquí.",
  code: "Tu código",
  named: (name: string) => `Dice llamarse: ${name}`,
  from: (place: string, seconds: number) => {
    const ago =
      seconds < 60
        ? counts(seconds, { one: "# segundo", other: "# segundos" })
        : counts(Math.floor(seconds / 60), { one: "# minuto", other: "# minutos" });
    return `Se pidió desde ${place} hace ${ago}.`;
  },
  caution: "Presiona Sí solo si acabas de escribir npx @ruken/cli sign-in.",
  yes: "Sí",
  no: "No",
  done: "Puedes cerrar esta página y volver a tu terminal.",
  see: "Ver tus computadoras",
  refused: "Sin problema",
  stopped: "Esa computadora no puede usar tu cuenta de Ruken.",
  back: "Volver a tu cuenta",
  problem: {
    wrong: "Ese código no es correcto. Ejecuta npx @ruken/cli sign-in otra vez.",
    ran_out: "Ese código caducó. Ejecuta npx @ruken/cli sign-in otra vez.",
    answered: "Ese código ya se usó. Ejecuta npx @ruken/cli sign-in otra vez.",
    too_many_wrong: "Demasiados códigos incorrectos. Espera 10 minutos e inténtalo de nuevo.",
    too_many_computers: "Tienes 20 computadoras. Quita una primero.",
    too_many_keys: "Tienes 20 claves. Quita una primero.",
    no_role: "Ya no puedes dar ese permiso. Elige otra vez lo que puede hacer.",
    limited: "Demasiados intentos. Espera un rato e inténtalo de nuevo.",
  },
} satisfies ComputersWords;
