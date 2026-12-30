import type { SendWords } from "./shape.ts";

export const words = {
  yourTurn: {
    sentBy: "De parte de",
    unseenLabel: "Te toca, novedades",
    empty: { title: "Aún no te han enviado nada", line: "Cuando un amigo te envíe un juego, aparecerá aquí." },
    end: {
      title: "Eso es todo lo que enviaron tus amigos",
      line: "Ya viste todos los juegos que te enviaron tus amigos.",
    },
    back: "Volver a Nuevo",
    remove: "Quitar",
    removeLabel: "Quitar de Te toca",
    removed: "Quitado de Te toca",
  },
  pick: "Elige uno o más amigos. Lo verán en Te toca.",
  full: "Puedes enviarlo a un máximo de 50 amigos a la vez.",
  undoing: "Deshaciendo",
  loadingFailed: "Tus amigos no cargaron.",
  queued: "Esperando conexión.",
} satisfies SendWords;
