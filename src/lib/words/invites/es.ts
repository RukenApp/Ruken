import type { InviteWords } from "./shape.ts";

export const words: InviteWords = {
  beta: "Beta privada",
  only: "Por ahora, a Ruken solo se entra con invitación.", sent: "¿Tienes una invitación? Abre el enlace que te enviaron.",
  join: "Unirme a la lista de espera", make: "¿Primera vez? Únete a la lista de espera",
  signUp: {
    invited: "Te invitaron a Ruken", line: "Regístrate y te avisaremos cuando puedas entrar.",
    old: "Esta invitación ya no funciona. Regístrate para unirte a la lista de espera y te avisaremos cuando puedas entrar.",
    nophone: { phone: "Ninguna cuenta usa este número todavía. Revísalo o únete a la lista de espera.", email: "Ninguna cuenta usa este correo todavía. Revísalo o únete a la lista de espera." },
  },
  waiting: {
    title: "Estás en la lista de espera", thanks: (name: string) => `Gracias, ${name}.`, few: "Vamos dejando entrar a unas pocas personas a la vez.",
    phone: "Vuelve e inicia sesión cuando quieras para ver si ya puedes entrar.", email: "Te enviaremos un correo cuando puedas entrar.",
    still: "Aun así puedes ver todos los clips.", now: "¿Tienes una invitación? Abre el enlace que te enviaron y entrarás al instante.",
  },
  home: {
    title: "Por ahora, solo con invitación", line: "Primero estamos probando Ruken con un grupo pequeño.",
    terms: "Inicia sesión para jugar. Por ahora, a Ruken solo se entra con invitación, y es gratis hasta el lanzamiento.",
    cost: { when: "Ahora, en la beta privada", line: "Todos los juegos, en cuanto puedas entrar." },
  },
};
