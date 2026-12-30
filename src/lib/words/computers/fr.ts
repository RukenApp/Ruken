import { countsIn } from "../counts.ts";
import type { ComputersWords } from "./shape.ts";

const counts = countsIn("fr");

export const words = {
  defaultName: "Un ordinateur",
  somewhere: "lieu inconnu",
  warning: (here: string) =>
    `Où tu te trouves : ${here}. Si tu ne viens pas de taper npx @ruken/cli sign-in, appuie sur Non.`,
  title: "Laisser cet ordinateur utiliser ton Ruken ?",
  type: "Laisser un ordinateur utiliser ton Ruken ?",
  instructions: "Tape npx @ruken/cli sign-in sur ton ordinateur. Il affiche un code. Saisis ce code ici.",
  code: "Ton code",
  named: (name: string) => `Il se présente comme : ${name}`,
  from: (place: string, seconds: number) => {
    const ago =
      seconds < 60
        ? counts(seconds, { one: "# seconde", other: "# secondes" })
        : counts(Math.floor(seconds / 60), { one: "# minute", other: "# minutes" });
    return `Demande faite il y a ${ago}. Lieu : ${place}.`;
  },
  caution: "N'appuie sur Oui que si tu viens toi-même de taper npx @ruken/cli sign-in.",
  yes: "Oui",
  no: "Non",
  done: "Tu peux fermer cette page et revenir à ton terminal.",
  see: "Voir tes ordinateurs",
  refused: "Pas de problème",
  stopped: "Cet ordinateur ne peut pas utiliser ton Ruken.",
  back: "Retour à ton compte",
  problem: {
    wrong: "Ce code n'est pas bon. Relance npx @ruken/cli sign-in.",
    ran_out: "Ce code a expiré. Relance npx @ruken/cli sign-in.",
    answered: "Ce code a déjà reçu une réponse. Relance npx @ruken/cli sign-in.",
    too_many_wrong: "Trop de codes faux. Attends 10 minutes et réessaie.",
    too_many_computers: "Tu as 20 ordinateurs. Retires-en un d'abord.",
    too_many_keys: "Tu as 20 clés. Retires-en une d'abord.",
    no_role: "Tu ne peux plus donner cet accès. Choisis à nouveau ce qu'il peut faire.",
    limited: "Trop d'essais. Attends un moment et réessaie.",
  },
} satisfies ComputersWords;
