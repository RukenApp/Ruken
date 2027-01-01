import type { EmailWords } from "./shape.ts";

/** What signing in with an email adds to the words for a phone. Only the sheets that ask for one load it. */
export const words = {
  wrong: "Ese correo no parece correcto. Revísalo e inténtalo de nuevo.",
  way: "Teléfono o correo",
  ways: { phone: "Teléfono", email: "Correo" },
  live: "Dónde vives",
  changeCountry: "Cambiar país",
  noTexts: (country: string) => `Aún no podemos enviar SMS a ${country}.`,
  emailOnly: "Solo correo",
  texts: "Los SMS a menudo no llegan en China.",
  useEmail: "Usar correo",
  byPhone: "Me uní con un número de teléfono",
  phoneWrong:
    "Esa contraseña no coincide. Inténtalo de nuevo. ¿La olvidaste? Por ahora no podemos enviar códigos por SMS, así que usa el correo que agregaste.",
  /** The getting-in cards for someone who picked Email. What isn't here reads the same. */
  gettingIn: {
    title: {
      code: "Escribe el código que enviamos a tu correo",
      parentsent: "Le enviamos un correo a tu madre o padre",
    },
    phoneHint: "Tu correo",
    text: "Enviarme el código",
    texting: "Enviando el correo",
    hint: (age: number) => `Te enviaremos un código por correo. Debes tener ${age} años o más.`,
    sent: (email: string) =>
      `Enviamos un código de 6 números a ${email}. ¿No lo ves? Mira en tu correo no deseado o spam.`,
    sentIf: (email: string) =>
      `Si una cuenta de Ruken usa ${email}, enviamos allí un código de 6 números. ¿No lo ves? Mira en tu correo no deseado o spam, o prueba con otro correo.`,
    resentIf: "Si una cuenta lo usa, enviamos un código nuevo. Usa el correo más reciente.",
    taken: "Este correo ya tiene una cuenta.",
    nophone: "Ninguna cuenta usa este correo todavía. Revísalo o crea una cuenta.",
    locked:
      "Demasiados intentos fallidos. Para proteger tu cuenta, te enviaremos un código por correo y elegirás una contraseña nueva.",
    guessed: "Revisa dónde vives. Corrígelo si está mal.",
    parentPhone: "El correo de tu madre o padre",
    own: "Ese es tu propio correo. Escribe el de tu madre o padre.",
    parentFailed: "No pudimos enviar un correo a esa dirección. Revísala e inténtalo de nuevo.",
    parent: "Enviarle el correo",
    parentTexting: "Enviando el correo",
    wait: (email: string) => `Enviaremos un solo correo a ${email} cuando Ruken abra en tu país.`,
  },
  /** The same, for a code that was emailed. */
  code: {
    label: "El código del correo",
    wrong: "Ese código no coincide. Revisa el correo e inténtalo de nuevo.",
    resent: "Enviamos un código nuevo. Usa el correo más reciente.",
    changeNumber: "Cambiar correo",
  },
  settings: {
    why: "Así nadie más puede agregar un correo.",
    whyNow: "Desde ahora, en Ruken inicias sesión con tu correo. Escribe tu contraseña y luego agrega tu correo.",
    whyChange: "Así nadie más puede cambiar tu correo.",
    none: "Agrega tu correo y luego inicia sesión con él.",
    now: (email: string) => `Tu correo actual es ${email}. Escribe el nuevo.`,
    field: "Tu correo",
    check: "Te enviamos un código por correo para comprobar que es tuyo.",
    used: "Alguien ya usa este correo en Ruken. Escribe otro.",
    added: "Correo agregado",
    changed: "Correo cambiado",
    changedLine: (email: string) =>
      `A partir de ahora, inicia sesión con ${email}. También escribimos a tu correo anterior para avisar del cambio.`,
    forgot: (email: string) => `Enviaremos un código a ${email}. Después eliges una contraseña nueva.`,
    sent: (email: string) =>
      `Enviamos un código de 6 números a ${email}. ¿No lo ves? Mira en tu correo no deseado o spam.`,
    noPhone: "Agrega tu número de teléfono y luego inicia sesión con tu teléfono o tu correo.",
    whyNoPhone: "Así nadie más puede agregar un número de teléfono.",
    addedPhone: "Número de teléfono agregado",
    addedLine: {
      phone: (email: string) => `Ya puedes iniciar sesión con ${email}.`,
      email: (phone: string) => `Ya puedes iniciar sesión con tu correo o con ${phone}.`,
    },
  },
} satisfies EmailWords;
