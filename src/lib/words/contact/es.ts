import type { ContactWordsShape } from "./shape.ts";

export const words = {
  locale: "es",
  title: "Contacta con Ruken",
  description:
    "Escribe a Ruken, con cuenta o sin ella: una imagen íntima, una copia, tus datos, seguridad o cualquier otra cosa.",
  headline: "Contacta con Ruken",
  intro: "Elige de qué se trata. No necesitas una cuenta, y una persona de Ruken lee cada mensaje.",
  email: "O envíanos un email:",
  danger: "Si alguien está en peligro ahora mismo, llama primero al número de emergencias de tu país.",
  member: { title: "¿Tienes una cuenta?", line: "La respuesta llega a tu bandeja.", button: "Pregunta a Ruken" },
  kinds: {
    "private-picture": {
      row: "Una imagen íntima mía",
      line: "Una foto o un video con desnudos o sexual, subido sin permiso. Real o hecho con IA.",
      title: "Pide que quitemos una imagen íntima",
      lines: [
        "Cuéntanos si hay en Ruken una foto o un video con desnudos o sexual sin el permiso de la persona. Puede ser real o estar hecho con IA.",
        "Si la solicitud es real, lo quitamos en 48 horas, junto con las copias que podamos encontrar.",
        "No nos envíes la imagen. Dinos dónde está.",
      ],
      young:
        "¿La persona que aparece tiene menos de 18 años? Dilo en tu mensaje. Take It Down, un servicio gratuito, ayuda a quitar esas imágenes también de otros sitios.",
      youngLink: "Ir a Take It Down",
    },
    copying: {
      row: "Alguien copió mi obra",
      line: "Un juego, arte, música o textos tuyos, en Ruken sin tu permiso.",
      title: "Avísanos de una obra copiada",
      lines: [
        "Esto es para quien es dueño de la obra, o para alguien a quien dejó actuar en su nombre. Es un aviso legal, así que pedimos lo que pide la ley.",
        "Puede que se lo mostremos a la persona que la subió.",
      ],
      read: "Qué hacemos con las obras copiadas",
    },
    "put-back": {
      row: "Quitaron lo mío por error",
      line: "Quitamos algo tuyo por ser una copia, y no lo era.",
      title: "Pide que lo volvamos a poner",
      lines: [
        "Esto es para algo que quitamos porque alguien dijo que era una copia. Es una respuesta legal a su aviso, así que se la enviamos, con tu nombre y tu dirección.",
        "Si esa persona no va a los tribunales, lo volvemos a poner entre 10 y 14 días hábiles después de recibir esto.",
      ],
      read: "Qué hacemos con las obras copiadas",
    },
    privacy: {
      row: "Mis datos",
      line: "Ver, corregir o borrar lo que Ruken guarda sobre ti.",
      title: "Pregunta por tus datos",
      lines: [
        "Pregunta qué guardamos sobre ti, pide una copia, o pide que lo corrijamos o lo borremos. Dinos cuál de esas cosas quieres.",
        "Si tienes una cuenta, escribe abajo su correo. Te enviamos ahí un código y tú nos lo devuelves. Así sabemos que eres tú.",
        "No enviamos, cambiamos ni borramos nada hasta saber que la cuenta es tuya.",
      ],
      read: "Lee qué guardamos",
    },
    police: {
      row: "Policía, tribunales y abogados",
      line: "Una solicitud legal o una carta legal.",
      title: "Solicitudes legales",
      lines: [
        "Dinos quién eres, dónde trabajas, qué pides y según qué ley. Te diremos adónde enviar los papeles.",
        "Si hay una vida en peligro, dilo primero.",
      ],
      read: "Lee qué guardamos",
    },
    access: {
      row: "Me cuesta usar Ruken",
      line: "Con un lector de pantalla, un teclado, la vista, el oído o las manos.",
      title: "Cuéntanos qué cuesta usar",
      lines: ["Cuéntanos qué querías hacer, qué te lo impidió y qué usas, por ejemplo un lector de pantalla."],
      read: "Usar Ruken con una discapacidad",
    },
    security: {
      row: "Un problema de seguridad",
      line: "Una forma de entrar en la cuenta o los datos de alguien.",
      title: "Avisa de un problema de seguridad",
      lines: [
        "Cuéntanos qué encontraste y cómo verlo.",
        "Usa tu propia cuenta. No mires, cambies ni guardes datos de otras personas. No hagas que Ruken vaya lento ni le envíes una avalancha de solicitudes, y no intentes engañar a nadie. Danos tiempo para arreglarlo antes de contárselo a nadie más. Esto cubre ruken.io, las apps, la herramienta de línea de comandos, el kit para juegos y el código público de Ruken, pero no los juegos que hicieron otras personas.",
        "Si buscas problemas de seguridad de buena fe y sigues las reglas de esta página, no tomaremos acciones legales contra ti ni le pediremos a la policía que lo haga. Tienes nuestro permiso para buscar así, y eso no va contra nuestros Términos. Si rompes una regla sin querer, detente y avísanos, y la promesa sigue en pie. No podemos prometerlo en nombre de nadie más, como el autor de un juego o una empresa que usamos.",
      ],
    },
    other: {
      row: "Otra cosa",
      line: "Prensa, colaborar o cualquier cosa que no esté aquí.",
      title: "Escribe a Ruken",
      lines: ["Cuéntanoslo con tus palabras."],
    },
  },
  back: "Todas las formas de escribirnos",
  fields: {
    work: "¿Qué es tuyo?",
    where: "¿En qué parte de Ruken está?",
    words: "Tu mensaje",
    name: "Tu nombre completo",
    email: "Tu correo",
    address: "Tu dirección",
    phone: "Tu número de teléfono",
  },
  hints: {
    work: "Di qué es, con un enlace si lo hay.",
    where: "La dirección de la página, como ruken.io/g/… o ruken.io/@…, y qué buscar ahí.",
    words: "Cualquier cosa que nos ayude.",
    signs: "Escribir tu nombre es tu firma.",
    email: "Te respondemos aquí.",
  },
  more: "¿Hay algo más que debamos saber?",
  page: "¿Qué página era?",
  wrong: "¿Cuál fue el error?",
  swear: "Marca cada cosa que sea verdad",
  swears: {
    about_me: "Soy la persona que aparece, o esa persona me deja pedirlo en su nombre.",
    no_yes: "Creo de buena fe que se subió sin el permiso de esa persona.",
    not_allowed: "Creo de buena fe que ni el dueño, ni su representante, ni la ley permiten este uso de la obra.",
    truth: "Este aviso es correcto y, bajo pena de perjurio, la obra es mía o puedo actuar en nombre de su dueño.",
    mistake: "Bajo pena de perjurio, creo de buena fe que se quitó por error o porque se confundió con otra cosa.",
    court:
      "Acepto el tribunal federal del lugar donde vivo, o cualquier tribunal donde se pueda encontrar a Ruken si vivo fuera de Estados Unidos, y aceptaré los papeles legales de la persona que envió el aviso o de quien actúe por ella.",
  },
  keeps: "Usamos lo que envías solo para resolverlo.",
  keepsLink: "Lee qué guardamos",
  send: "Enviar",
  missing: {
    empty: "Esto está vacío.",
    email: "Esto no parece un correo.",
    tick: "Márcalo si es verdad. Lo necesitamos.",
  },
  failed: "No se envió. Inténtalo de nuevo.",
  limited: "Hoy se envió mucho desde aquí. Inténtalo más tarde.",
  done: {
    title: "Lo recibimos",
    number: (number: string) => `Tu número es ${number}.`,
    picture:
      "Una persona de Ruken lo revisa y, si es real, la imagen se quita en 48 horas. Te escribiremos por correo.",
    line: "Una persona de Ruken lo lee y responde por correo.",
    go: "Ver el feed",
  },
  mail: {
    subject: "Ruken recibió tu mensaje",
    came: (number: string) => `Recibimos tu mensaje. Su número es ${number}.`,
    picture:
      "Una persona lo revisa y, si la imagen íntima es real, se quita en 48 horas. Te escribiremos cuando terminemos.",
    soon: "Una persona de Ruken lo lee y te responde aquí. Si no nos escribiste, no tienes que hacer nada.",
    answer: "Ruken respondió a tu mensaje",
    asks: "Ruken tiene una pregunta sobre tu mensaje",
    back: (number: string) => `Para responder, escríbenos en ruken.io/contact y dinos tu número, ${number}.`,
    about: (number: string) => `Esto es sobre tu mensaje ${number}.`,
  },
  copyright: {
    title: "Obras copiadas",
    description: "Cómo avisar a Ruken de que copiaron tu obra, y qué pasa después.",
    headline: "Obras copiadas",
    intro:
      "Lo que hay en Ruken debería ser de la persona que lo puso ahí. Si algo tuyo está aquí sin tu permiso, lo quitamos.",
    parts: [
      {
        title: "Si es tuyo",
        text: "Envíanos un aviso. Dice qué es tuyo, en qué parte de Ruken está y cómo contactarte, y lleva tu firma. Cuando tiene todo eso, lo quitamos rápido y se lo decimos a la persona que lo subió.",
      },
      {
        title: "Si quitamos lo tuyo por error",
        text: "Envíanos una respuesta. Se la pasamos a la persona que envió el aviso. Si no va a los tribunales, lo volvemos a poner entre 10 y 14 días hábiles después de recibir tu respuesta.",
      },
      {
        title: "Si alguien copia una y otra vez",
        text: "Cerramos las cuentas de quienes siguen subiendo lo que no es suyo. Primero hay una advertencia, luego una pausa de 7 días, luego de 30 días, y después la cuenta se cierra para siempre. Si es muy grave, la cerramos de inmediato.",
      },
      {
        title: "Di la verdad",
        text: "En Estados Unidos, quien envía a sabiendas un aviso falso o una respuesta falsa puede tener que pagar el daño que cause.",
      },
    ],
    tell: "Avísanos de una obra copiada",
    back: "Pide que lo volvamos a poner",
  },
  access: {
    title: "Usar Ruken con una discapacidad",
    description: "Qué funciona en Ruken con un lector de pantalla, un teclado o un mando, y qué no funciona todavía.",
    headline: "Usar Ruken con una discapacidad",
    intro:
      "Ruken debería funcionar para todo el mundo. Lo hacemos siguiendo las reglas comunes de la web para eso, WCAG 2.2 AA, y una máquina revisa cada pantalla con ellas.",
    works: {
      title: "Qué funciona",
      lines: [
        "Todos los botones funcionan con teclado o mando, y puedes ver en cuál estás.",
        "Las páginas le dicen a un lector de pantalla qué son.",
        "Puedes agrandar las letras en tu navegador.",
        "Puedes apagar las animaciones en Ajustes. Se apagan solas si tu dispositivo pide menos movimiento.",
      ],
    },
    not: {
      title: "Qué no funciona todavía",
      lines: [
        "Los clips no tienen subtítulos.",
        "Los autores hacen los juegos, así que algunos no se pueden jugar con un lector de pantalla o con una sola mano.",
        "Las personas que usan un lector de pantalla cada día no han probado todo Ruken.",
      ],
    },
    tell: "Cuéntanos qué cuesta usar",
  },
} satisfies ContactWordsShape;
