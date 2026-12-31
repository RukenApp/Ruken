import type { MessageWords } from "./shape.ts";

// Every text and email Ruken words itself, but the maker news (notices). `site` is the site's address.
// A text costs one part while it has no á, í, ó or ú (they aren't in GSM-7; é, ñ and ¿ are), so the texts are worded without them.
export const words = {
  locale: "es",
  letIn: {
    subject: "Ya puedes entrar",
    button: "Iniciar sesión",
    body: (site: string) => `Ruken: ya puedes entrar. Inicia sesión y empieza a jugar: ${site}/sign-in`,
  },
  already: {
    subject: "Ya tienes una cuenta de Ruken",
    button: "Iniciar sesión",
    body: (site: string) => `Ruken: ya tienes una cuenta de Ruken. Entra o crea otra contraseña: ${site}/sign-in`,
  },
  passwordChanged: {
    subject: "Cambió tu contraseña de Ruken",
    button: "Elegir otra contraseña",
    body: (site: string) =>
      `Ruken: tienes una contraseña nueva y cerramos todas tus sesiones. ¿Fue otra persona? Elige otra: ${site}/forgot-password`,
  },
  newSignIn: {
    subject: "Nuevo inicio de sesión en tu Ruken",
    button: "Elegir otra contraseña",
    device: { phone: "Teléfono", tablet: "Tableta", computer: "Computadora" },
    body: (site: string, where: string) =>
      `Ruken: nuevo inicio de sesión en tu cuenta (${where}). ¿No fuiste tú? Elige otra contraseña: ${site}/forgot-password`,
  },
  signInPaused: {
    subject: "El acceso a Ruken está en pausa",
    button: "Elegir otra contraseña",
    body: (site: string) =>
      `Ruken: demasiadas contraseñas incorrectas. Pausamos el acceso una hora. ¿Fue otra persona? Elige una nueva: ${site}/forgot-password`,
  },
  phoneChanged: {
    subject: "Cambió tu número de teléfono de Ruken",
    body: (site: string) => `Tu cuenta de Ruken ahora tiene otro teléfono. Si fue otra persona, pide ayuda en ${site}.`,
  },
  emailChanged: {
    subject: "Cambió tu correo de Ruken",
    body: (site: string) => `Tu cuenta de Ruken ahora tiene otro correo. Si fue otra persona, pide ayuda en ${site}.`,
  },
  /** `name` is the teen's first name as they typed it. */
  parent: {
    button: "Responder",
    subject: (name: string) => `${name} te preguntó por Ruken`,
    body: (name: string, link: string) =>
      `Tu hijo o hija ${name} quiere un feed de Ruken que aprenda lo que le gusta. Acepta o rechaza: ${link}`,
  },
  /** The code by email. By text it is in Twilio's own words. */
  code: {
    subject: "Tu código de Ruken",
    body: (code: string) =>
      `Tu código de Ruken es ${code}. Nos demuestra que eres tú y funciona durante 10 minutos. No se lo des a nadie. Si no lo pediste, no tienes que hacer nada.`,
  },
  /** The notices someone asks for under "Texts we send" (site.html#texts). STOP is what Twilio listens for, in every language. */
  texts: {
    playtest: (game: string, link: string) =>
      `Ruken: Ya puedes probar ${game} como tester. ${link} Responde STOP para cancelar.`,
    extra: (maker: string, extra: string, game: string, link: string) =>
      `Ruken: ${maker} puso ${extra} en ${game}. ${link} Responde STOP para cancelar.`,
    wishlist: (game: string, link: string) =>
      `Ruken: ${game}, de tu lista de deseos, ya se puede jugar. ${link} Responde STOP para cancelar.`,
    answer: (link: string) => `Ruken: Tienes respuesta de una persona de Ruken. ${link} Responde STOP para cancelar.`,
  },
} satisfies MessageWords;
