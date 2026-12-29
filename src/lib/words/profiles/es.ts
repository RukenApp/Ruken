import { countsIn } from "../counts.ts";
import type { ProfileWords } from "./shape.ts";

const counts = countsIn("es");

export const words = {
  /** Stands in for a name that is hidden. Everybody has one. */
  standIn: (n: number) => `Jugador ${n}`,
  makerPage: {
    edit: "Editar página", more: "Más", links: "Enlaces", games: "Juegos", gameCount: (n: number) => counts(n, { one: "juego", other: "juegos" }), team: "El equipo", elsewhere: "En otros sitios", share: "Compartir esta página",
    kinds: { label: "Ver como", member: "Miembro", maker: "Autor", creator: "Creador" }, play: (game: string) => `Jugar ${game}`,
    gone: "No encontramos esta página", moved: "Cambió de lugar o se retiró.", back: "Volver al feed",
    gameOn: (site: string) => `Un juego en ${site}`,
    title: "Ponle un nombre al enlace.", titleLong: "El nombre de un enlace puede tener hasta 60 caracteres.",
    addressLong: "Esa dirección es demasiado larga.", https: "Un enlace empieza con https://",
    limit: "Puedes tener hasta 30 enlaces.", kind: "Elige un tipo de enlace.",
    unknown: "Aún no tenemos un icono para ese sitio. Agrégalo como enlace.",
    sections: "Elige cada sección una sola vez.",
    photoType: "Una foto es una imagen JPEG, PNG o WebP.",
    photoLarge: (size: string) => `Esa foto pesa ${size} MB. Una foto puede pesar hasta 5 MB.`,
    photoBad: "Ese archivo no parece una imagen. Guárdalo como JPEG o PNG e inténtalo de nuevo.",
    taken: "Esa ya está en uso. Elige otra.", address: "Usa de 3 a 30 letras, números, puntos o guiones.",
    name: "Usa de 1 a 40 caracteres.", line: "Usa hasta 100 caracteres.", theme: "Elige uno de los colores que aparecen.",
    confirm: "Escribe la dirección de tu página.", missing: "No encontramos ese enlace.",
    sites: { steam: "Steam", itch: "itch.io", google: "Google Play", apple: "la App Store", epic: "Epic Games", gog: "GOG" },
  },
  pageEditor: {
    title: "Tu página", back: "Atrás", save: "Guardar", saving: "Guardando…", next: "Siguiente",
    failed: "No pudimos guardarlo. Inténtalo de nuevo.", see: "Ver tu página",
    opened: (count: number) => counts(count, { one: "Se abrió # vez.", other: "Se abrió # veces." }),
    rooms: { banner: "Portada", sections: "Secciones", address: "Dirección", name: "Nombre", about: "Sobre ti", photo: "Foto", colours: "Colores", links: "Enlaces" },
    use: "Usar esto", takeOff: "Quitar la portada", saved: "Guardado",
    sections: { links: "Enlaces", activity: "Lo que ven tus amigos", reposts: "Reposts", reviews: "Reseñas", games: "Juegos" },
    questions: {
      banner: "Elige una portada para tu página", sections: "¿Qué va en tu página?",
      address: "Elige la dirección de tu página", name: "¿Cómo debe llamarte tu página?", about: "Di una línea sobre ti",
      photo: "Agrega una foto a tu página", colours: "Elige los colores de tu página", "take-down": "¿Retirar tu página?",
    },
    address: (handle: string) => `ruken.io/@${handle}`,
    fanLink: "Tu enlace Trae a un fan cambia con tu dirección. El enlace viejo deja de funcionar y, si otra persona toma tu dirección anterior, cuenta para ella. Así que comparte tu enlace nuevo.",
    photo: "Elegir una foto", another: "Elegir otra foto", original: "Ruken", theme: (id: number) => `Wada ${id}`,
    previous: "Colores anteriores", more: "Más colores",
    range: (from: number, to: number, total: number) => `${from}–${to} de ${total}`,
    add: "Agregar un enlace", change: "Cambiar", hide: "Ocultar", show: "Mostrar", up: "Subir", down: "Bajar", remove: "Quitar",
    what: "¿Qué debe decir el enlace?", where: "¿A dónde lleva?", label: "Nombre del enlace", kind: "Tipo de enlace",
    kinds: { link: "Un enlace", game_elsewhere: "Un juego en otro sitio", social: "Un icono pequeño, para YouTube, Discord y similares" },
    takeDown: "Retirar", putBack: "Volver a ponerla", unlisted: "Tu página está retirada.",
    confirm: (handle: string) => `Tus juegos siguen publicados. Escribe @${handle} para retirar tu página.`,
  },
  // A name or a line of theirs that we hid. They can pick a new one at once.
  hid: {
    waits: { row: "Oculto hasta que lo vea una persona", name: "Ocultamos tu nombre hasta que lo vea una persona. Ya puedes elegir otro.", line: "Ocultamos tu línea hasta que la vea una persona. Ya puedes escribir otra." },
    down: { row: "Retirado", name: "Retiramos tu nombre. Ya puedes elegir otro.", line: "Retiramos tu línea. Ya puedes escribir otra." },
  },
  checks: {
    held: "En revisión", note: "Los jugadores no la ven hasta que la revise una persona. Ya puedes elegir otra.",
    refused: { photo: "No pudimos usar tu imagen nueva", banner: "No pudimos usar tu portada nueva" },
    keeps: { photo: "Se queda tu imagen anterior.", banner: "Se queda tu portada anterior." },
    another: { photo: "Elegir otra imagen", banner: "Elegir otra portada" },
    link: "No pudimos usar este enlace",
    linkReasons: {
      sexual: "Lleva a desnudos o sexo.", violence: "Lleva a algo demasiado sangriento.", hateful: "Lleva a algo cruel o que incita al odio.",
      copied: "Se hace pasar por otra persona.", unsafe: "Ese sitio no es seguro.", scam: "Es una estafa o pide contraseñas.",
      other: "Lleva a algo que no permitimos.",
    },
    pictureReasons: {
      sexual: "Mostraba desnudos o sexo.", violence: "Era demasiado sangrienta.", hateful: "Era cruel o incitaba al odio.",
      copied: "Era de otra persona.", unsafe: "No era segura para los jugadores.", scam: "Parecía una estafa.",
      other: "Mostraba algo que no permitimos.",
    },
  },
  // Said to a page's owner while Ruken has it down. The keys are the reasons staff can give.
  takenDown: {
    title: "Ruken retiró tu página", line: "Nadie más puede ver tu página.",
    reasons: {
      sexual: "No era apta para niños.", hateful: "Era cruel o incitaba al odio.", copied: "Se hacía pasar por otra persona.",
      scam: "Un enlace llevaba a un sitio malo.", other: "Tenía algo que no permitimos.",
    },
  },
  pageReport: {
    title: "Denunciar esta página", withdraw: "Retirar mi denuncia", change: "Cambiar denuncia",
    reasons: { sexual: "No es apta para niños", hateful: "Es cruel o incita al odio",
      copied: "Se hace pasar por otra persona", scam: "Un enlace lleva a un sitio malo" },
    failed: "Tu denuncia no cargó.", kept: "No pudimos retirar tu denuncia.",
  },
} satisfies ProfileWords;
