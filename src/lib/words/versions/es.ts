import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { VersionWords } from "./shape.ts";

// Every word a maker reads about sending a .zip and about the versions of a game (Slice 4b). How long ago comes in as whole days.
const counts = countsIn("es");
const connection = "Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.";
const didntSend = `No se envió. ${connection}`;
const span = (days: number) =>
  days < 7
    ? counts(days, { one: "# día", other: "# días" })
    : days < 30
      ? counts(Math.floor(days / 7), { one: "# semana", other: "# semanas" })
      : days < 365
        ? counts(Math.floor(days / 30), { one: "# mes", other: "# meses" })
        : counts(Math.floor(days / 365), { one: "# año", other: "# años" });
const ago = (days: number) => (days < 1 ? "hoy" : `hace ${span(days)}`);

export const words = {
  ago,
  zip: {
    computer: "En mi computadora",
    hint: "Suelta un .zip que tenga un index.html dentro.",
    limit: "Hasta 500 MB. Debe arrancar en un navegador web.",
    pick: "Elegir un .zip",
    drop: "o suéltalo aquí",
    sending: (name: string) => `Enviando ${name}`,
    progress: (sent: string, all: string) => `${sent} de ${all}`,
    opening: "Abriéndolo…",
    stop: "Detener",
    done: "Enviado. Arranca bien.",
    change: "Cambiar",
    another: "Elegir otro",
    retry: "Reintentar",
    failed: "No se envió",
    failedLine: connection,
    big: (size: string) => `Pesa ${size}`,
    bigLine: "Los juegos pesan hasta 500 MB. Hazlo más ligero y vuelve a elegirlo.",
    refused: "No podemos usar este .zip",
    noIndex: "No tiene ningún index.html. Pon index.html en la carpeta principal del .zip y vuelve a elegirlo.",
    notZip: "Elige un archivo que termine en .zip.",
    broken: "No pudimos abrir ese .zip. Créalo de nuevo y vuelve a elegirlo.",
    locked: "Ese .zip tiene contraseña. Crea uno sin contraseña y vuelve a elegirlo.",
    link: (path: string) => `${path} es un enlace a otro archivo. Pon el archivo mismo en el .zip y vuelve a elegirlo.`,
    lfs: (path: string) =>
      `${path} está guardado con Git LFS, así que el archivo mismo no está en el .zip. Ponlo dentro y vuelve a elegirlo.`,
    expired: "Tardó demasiado en enviarse. Elige el .zip otra vez.",
  },
  send: {
    title: "Versión nueva",
    line: "Envía tus archivos más nuevos. Los jugadores conservan la versión que tienen hasta que hayamos revisado la nueva.",
    have: "Los jugadores tienen",
    newest: (label: string) => `Lo más nuevo en GitHub, será la ${label}`,
    ago: agoIn("es", "hace un momento"),
    noGit: (label: string) =>
      `No hay GitHub conectado. Suelta un .zip que tenga un index.html dentro. Será la ${label}.`,
    git: "GitHub no responde ahora mismo. Aun así puedes enviar tus archivos más nuevos.",
    post: "Publicarlo en Novedades",
    postLine: "Cuando se publique, la página de tu juego dirá:",
    change: "Cambiar el texto",
    postTitle: "Título",
    body: "Novedades",
    letters: (n: number, of: number) => `${n} de ${of} letras.`,
    send: "Enviarla a revisión",
    sending: "Enviando…",
    retry: "Reintentar",
    failed: didntSend,
    needZip: "Primero elige el .zip con tus archivos más nuevos.",
  },
  list: {
    title: "Versiones",
    line: "Todas las versiones que enviaste. Prueba una, envía una o vuelve a una anterior con un toque.",
    send: "Enviar la más nueva",
    tile: (label: string) => `Los jugadores tienen la ${label}`,
    tileNone: "Envía una nueva o vuelve atrás",
    named: (label: string, name: string) => `${label} · “${name}”`,
    first: (label: string) => `${label} · Primera versión`,
    live: "Publicada",
    waiting: "Esperando revisión",
    waits: (days: number) => `Enviada ${ago(days)} · esperando revisión`,
    has: (days: number, size: string) =>
      days < 1
        ? `La tienen los jugadores · desde hoy · ${size}`
        : `La tienen los jugadores desde hace ${span(days)} · ${size}`,
    before: (days: number, size: string) => `${ago(days)[0]!.toUpperCase()}${ago(days).slice(1)} · ${size}`,
    unused: (days: number, size: string) => `Enviada ${ago(days)} · los jugadores nunca la tuvieron · ${size}`,
    sentBack: (days: number) => `Devuelta ${ago(days)}`,
    again: "Enviar otra vez",
    try: "Probarla",
    back: "Volver a esta",
    forward: "Avanzar a esta",
    one: "Cuando envíes una versión nueva, la anterior aparecerá aquí para que puedas volver a ella.",
    note: "Las partidas guardadas siguen funcionando si vuelves atrás. Cada versión se queda un año.",
    askBack: (label: string) => `¿Volver a la ${label}?`,
    askForward: (label: string) => `¿Avanzar a la ${label}?`,
    ask: (label: string, from: string, back: boolean) =>
      `Los jugadores reciben la ${label} de inmediato. Ya se revisó antes, así que no tiene que esperarnos. Puedes ${back ? "avanzar" : "volver"} otra vez a la ${from} cuando quieras.`,
    yesBack: (label: string) => `Volver a la ${label}`,
    yesForward: (label: string) => `Avanzar a la ${label}`,
    keep: (label: string) => `Conservar la ${label}`,
    now: (label: string) => `Los jugadores tienen otra vez la ${label}.`,
    failedBack: (label: string) => `No se pudo volver. Los jugadores siguen teniendo la ${label}.`,
    failedForward: (label: string) => `No se pudo avanzar. Los jugadores siguen teniendo la ${label}.`,
  },
  notReady:
    "Los jugadores no pueden volver a tener esa versión sin una revisión. Envía sus archivos como versión nueva.",
} satisfies VersionWords;
