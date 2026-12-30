import type { TextWordsShape } from "./shape.ts";

export const words = {
  locale: "es",
  title: "SMS que enviamos",
  line: "Elige qué te enviamos por SMS. Los códigos para iniciar sesión llegan siempre.",
  kinds: {
    playtest: { title: "Invitaciones para ser tester", line: "Cuando un autor te deja entrar" },
    answer: { title: "Respuestas de Ruken", line: "Cuando te responde una persona de Ruken" },
    extra: { title: "Extras nuevos", line: "En juegos que tienes" },
    wishlist: { title: "Salen juegos de tu lista de deseos", line: "" },
  },
  stopped: {
    title: "Enviaste STOP, así que están desactivados",
    line: "Envía START al mismo número y luego activa lo que quieras.",
    account:
      "Hasta entonces tampoco podemos enviarte SMS sobre tu cuenta, como cuando cambia tu contraseña. Los códigos para iniciar sesión siguen llegando.",
  },
  fine: "Un enlace como máximo en cada SMS, siempre de ruken.io. Responde STOP a cualquier SMS para dejar de recibirlos todos. Pueden aplicarse tarifas de mensajes y datos.",
  failed: "No se guardó. Revisa tu Wi‑Fi o tus datos e inténtalo de nuevo.",
  count: (on: number) => (on === 0 ? "Desactivados" : on === 1 ? "1 activado" : `${on} activados`),
} satisfies TextWordsShape;
