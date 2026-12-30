import { countsIn } from "../counts.ts";
import type { TextWordsShape } from "./shape.ts";

const counts = countsIn("fr");

export const words = {
  locale: "fr",
  title: "Les SMS qu'on envoie",
  line: "Choisis ce qu'on t'envoie par SMS. Les codes de connexion arrivent toujours.",
  kinds: {
    playtest: { title: "Invitations à tester", line: "Quand un auteur t'accepte" },
    answer: { title: "Réponses de Ruken", line: "Quand une personne de Ruken te répond" },
    extra: { title: "Nouveaux extras", line: "Dans les jeux que tu as" },
    wishlist: { title: "Sorties de ta liste de souhaits", line: "" },
  },
  stopped: {
    title: "Tu as envoyé STOP, donc ces SMS sont désactivés",
    line: "Envoie START au même numéro, puis active ce que tu veux.",
    account:
      "D'ici là, on ne peut pas non plus t'écrire au sujet de ton compte, par exemple quand ton mot de passe change. Les codes de connexion arrivent quand même.",
  },
  fine: "Un seul lien au plus par SMS, toujours ruken.io. Réponds STOP à n'importe quel SMS pour tous les arrêter. Des frais de messages et de données peuvent s'appliquer.",
  failed: "Ça ne s'est pas enregistré. Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.",
  count: (on: number) => (on === 0 ? "Désactivés" : counts(on, { one: "# activé", other: "# activés" })),
} satisfies TextWordsShape;
