import type { AppsWordsShape } from "./shape.ts";

// Get the apps, while the apps come from Ruken alone and no store. The names of buttons are the device's own, in its own language.
export const words = {
  title: "Descarga las apps - Ruken",
  description: "Ten Ruken en tu computadora o en tu teléfono Android, o ponlo en la pantalla de inicio de tu iPhone.",
  headline: "Descarga las apps",
  intro: "Ruken en su propia ventana, sin el navegador alrededor. Los juegos y tu cuenta son los mismos.",
  download: "Descargar",
  size: (megabytes: number, version: string) => `Versión ${version}, ${megabytes} MB`,
  after: "Qué hacer después",
  other: "Para otro dispositivo",
  inApp: { title: "Ya estás en la app.", line: "Abre ruken.io en tu navegador para descargarla en otro dispositivo." },
  notYet: "Esta todavía no está lista. Ruken funciona en tu navegador, y ahí no falta nada.",
  play: "Ver el feed",
  why: "¿Por qué me avisa mi dispositivo?",
  whyLine:
    "Las Mac y las PC buscan un certificado que cuesta dinero, y todavía no lo hemos comprado. Android avisa de cualquier app que no viene de una tienda. Descarga las apps de Ruken solo aquí, en ruken.io.",
  update: "¿Cómo consigo una versión nueva?",
  updateLine:
    "La app muestra lo que hay en ruken.io, así que casi todos los cambios llegan solos. Cuando cambie la app misma, descárgala aquí otra vez.",
  systems: {
    mac: {
      name: "Mac",
      own: "Ruken para esta Mac",
      about: "Para cualquier Mac",
      steps: [
        { title: "Abre el archivo", detail: "Arrastra Ruken a Aplicaciones y ábrelo desde ahí." },
        { title: "Tu Mac dice que no puede comprobar Ruken", detail: "Pulsa Listo. No lo muevas a la papelera." },
        {
          title: "Abre Configuración del Sistema y luego Privacidad y seguridad",
          detail:
            "Baja hasta Seguridad y pulsa Abrir de todos modos. El botón está ahí más o menos una hora después de tu intento.",
        },
        {
          title: "Tu Mac pregunta una vez más",
          detail:
            "Di que sí y escribe la contraseña de tu Mac si te la pide. Después, Ruken se abre como cualquier otra app.",
        },
      ],
    },
    windows: {
      name: "Windows",
      own: "Ruken para esta PC",
      about: "Para Windows 10 y 11",
      steps: [
        {
          title: "Abre el archivo",
          detail: "Windows puede decir que protegió tu PC. Pulsa Más información y luego Ejecutar de todas formas.",
        },
        { title: "Sigue los pasos", detail: "Al terminar, Ruken está en tu menú Inicio." },
        {
          title: "¿No sale Ejecutar de todas formas?",
          detail:
            "Entonces está activado el Control inteligente de aplicaciones, que bloquea apps nuevas como la nuestra. Déjalo activado y usa Ruken en tu navegador.",
        },
      ],
    },
    linux: {
      name: "Linux",
      own: "Ruken para Linux",
      about: "Para Ubuntu 24.04, Debian 13 y versiones más nuevas, en computadoras Intel o AMD",
      steps: [
        { title: "Abre el archivo", detail: "Lo abre la tienda de apps de tu computadora. Pulsa Instalar." },
        { title: "Abre Ruken", detail: "Está con tus otras apps." },
      ],
    },
    android: {
      name: "Android",
      own: "Ruken para este teléfono",
      about: "Para Android 8 y versiones más nuevas",
      steps: [
        { title: "Abre el archivo", detail: "Tu teléfono puede preguntar si quieres conservarlo. Di que sí." },
        {
          title: "Tu teléfono pregunta si tu navegador puede instalar apps",
          detail: "Activa el permiso y vuelve atrás.",
        },
        { title: "Toca Instalar", detail: "Ruken está con tus otras apps." },
        {
          title: "¿Tu teléfono la bloqueó?",
          detail: "Algunos teléfonos Galaxy lo hacen. Deja esa protección activada y usa Ruken en tu navegador.",
        },
      ],
    },
    iphone: {
      name: "iPhone y iPad",
      own: "Ruken para iPhone y iPad",
      about: "Todavía no hay una app para descargar, pero Ruken puede estar en tu pantalla de inicio como si lo fuera.",
      steps: [
        { title: "Abre ruken.io en Safari", detail: "Toca Compartir. Si no lo ves, toca antes el botón …" },
        { title: "Toca Agregar a Inicio", detail: "Está más abajo en la lista. Después toca Agregar." },
        {
          title: "Abre Ruken desde tu pantalla de inicio",
          detail: "Puede que tengas que iniciar sesión otra vez ahí.",
        },
      ],
    },
  },
} satisfies AppsWordsShape;
