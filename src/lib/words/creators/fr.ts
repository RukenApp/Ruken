import { countsIn, type Counted } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { CreatorsWords } from "./shape.ts";

// Three rules hold here in every language: nothing says when something will happen, but for how long we keep an unlinked channel, nothing
// says or hints why a post is being checked, and nothing says that a person looks at every clip, because our AI does.
const counts = countsIn("fr");
/** "de" before a name: "de Marie", "d'Alice". */
const de = (name: string) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(name) ? `d'${name}` : `de ${name}`);
const connection = "Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.";
const didntSend = "Ce n'est pas parti. " + connection;
const retry = "Réessayer";
const tell = "On te préviendra dans ta boîte de réception.";
const looks = "Notre IA regarde chaque clip de fan avant que les autres le voient.";
const length = "Un clip de fan dure de 15 à 60 secondes.";
const nobodyElse = "Personne d'autre ne peut le voir pour le moment.";
const fanClips = (n: number) => counts(n, { one: "# clip de fan", other: "# clips de fan" });
const clips = (n: number) => counts(n, { one: "# clip", other: "# clips" });

export const words = {
  locale: "fr",
  connection,
  retry,
  loading: "Chargement",
  failed: "Ça ne s'est pas chargé",
  missing: "On ne trouve pas ça.",
  limited: "Tu as fait ça beaucoup de fois. Attends un peu, puis réessaie.",
  changed: "Ça a changé depuis que tu l'as ouvert. Regarde à nouveau.",
  places: { twitch: "Twitch", kick: "Kick" },

  // The tile on the Studio's home. `clips` and `streams` are for while only one of the two is open.
  tile: {
    title: "Studio de créateur",
    count: fanClips,
    linked: (places: string) => `Connecté : ${places}`,
    both: "Twitch et Kick",
    /** After how many there are. */ waiting: "en attente de vérification",
    empty: {
      both: "Publie des clips des jeux que tu adores, et montre tes directs Twitch ou Kick.",
      clips: "Publie des clips des jeux que tu adores.",
      streams: "Montre tes directs Twitch ou Kick.",
    },
    post: "Publier un clip de fan",
    link: "Connecter tes directs",
  },

  home: {
    title: "Studio de créateur",
    studio: "Retour au Studio",
    studioName: "Le Studio",
    back: "Retour au Studio de créateur",
    post: "Publier un clip de fan",
    clips: "Tes clips de fan",
    streams: "Tes directs",
    /** Links one. */ link: "Connecter",
    none: "Pas encore de clips de fan",
    noneLine: "Publie un clip d'un jeu que tu adores. Il passe dans le fil avec ton nom dessus.",
    streamsLine:
      "Lance un direct sur Twitch ou Kick pendant que tu joues à un jeu Ruken, et les gens voient ton direct dans le fil.",
    live: (place: string) => `Tu es en direct sur ${place}`,
    liveLine: (game: string) => `Tu joues à ${game}. Les gens voient ton direct dans le fil et sur la page du jeu.`,
    see: "Voir",
    // Live there, and not here. All but `game` are words of `CreatorChannel.answer`.
    notHere: (place: string) => `En direct sur ${place}, mais pas sur Ruken`,
    notHereWhy: {
      game: "Tu ne joues pas à un jeu Ruken qui autorise les directs, donc il ne s'affiche pas sur Ruken.",
      grown_ups: "Ton direct est marqué « pas pour tout le monde », donc il ne s'affiche pas sur Ruken.",
      unsure: "On ne peut pas savoir si ton direct convient à tout le monde, donc il ne s'affiche pas sur Ruken.",
    },
    how: "Joue au jeu sur Ruken pendant ton direct, et ton direct s'affiche ici.",
  },

  // Where one of your clips stands. The keys are `data-post`. Beside `checking` the page says nothing else, whatever it is checked for.
  state: {
    draft: "Pas terminé",
    making: "En préparation",
    failed: "Ça n'a pas marché",
    waiting: "En attente de vérification",
    shown: "Dans le fil",
    "sent-back": "À corriger",
    "asked-again": "Réexamen demandé",
    "taken-down": "Retiré",
    hidden: "Masqué",
    checking: "On vérifie ce clip",
  },
  // Why one was sent back or taken down. `fix` is only for one that was sent back, because a new clip can take its place.
  why: {
    sexual: { what: "Il montre ou dit quelque chose de sexuel.", fix: "Enlève ce passage, puis renvoie ton clip." },
    violence: { what: "Il est trop sanglant ou cruel.", fix: "Enlève ce passage, puis renvoie ton clip." },
    hateful: {
      what: "Il est méchant ou haineux.",
      fix: "Les clips de fan sont pour tout le monde. Enlève ce passage, puis renvoie ton clip.",
    },
    scam: {
      what: "Il ressemble à une arnaque ou demande des mots de passe.",
      fix: "Enlève ce passage, puis renvoie ton clip.",
    },
    private_info: {
      what: "Il montre des infos privées de quelqu'un.",
      fix: "Enlève les noms, les numéros et les adresses, puis renvoie ton clip.",
    },
    not_for_kids: {
      what: "Il n'est pas adapté aux enfants.",
      fix: "Les clips de fan sont pour tout le monde. Enlève ce passage, puis renvoie ton clip.",
    },
    other_game: {
      what: "Ce n'est pas le jeu que tu as choisi.",
      fix: "Choisis un clip de ce jeu, ou publie le tien sous le bon jeu.",
    },
    unsure: { what: "On n'a pas pu trancher pour ce clip.", fix: "Essaie un autre passage de ta vidéo." },
    music: {
      what: "Il contient de la musique qu'on ne peut pas utiliser.",
      fix: "Enlève la chanson, ou utilise ta propre musique, puis renvoie ton clip.",
    },
    copied: { what: "C'est la vidéo de quelqu'un d'autre.", fix: "Ne publie que des vidéos que tu as faites." },
    blurry: { what: "Il est trop flou, on ne voit rien.", fix: "Envoies-en un plus net." },
    shows_you: {
      what: "Il montre qui tu es.",
      fix: "N'y mets ni ton visage, ni ton nom complet, ni ton école, puis renvoie ton clip.",
    },
    other: { what: "Il ne respecte pas nos règles.", fix: "Essaie un autre clip." },
  },
  // Why one couldn't be made. The keys are the database's FanClipFailure. Only `ours` is our fault.
  broke: {
    too_short: `Il est trop court. ${length}`,
    too_long: `Il est trop long. ${length}`,
    too_slow: "Ce clip a mis trop de temps à se préparer. Essaies-en un autre.",
    unreadable: "On ne peut pas ouvrir cette vidéo. Enregistre-la à nouveau comme vidéo, puis choisis-la.",
    ours: "On n'a pas pu préparer ce clip. Réessaie.",
  },

  // One of your clips, on its own page and as a row of the list.
  clip: {
    back: "Tes clips de fan",
    of: (game: string) => `Clip de fan ${de(game)}`,
    by: (maker: string) => `par ${maker}`,
    play: "Lire ton clip",
    noSound: "Ce clip n'a pas de son.",
    sent: (ago: string) => `Envoyé ${ago}`,
    tell,
    looks,
    draft: "Reprends là où tu en étais.",
    goOn: "Continuer",
    sentBack: "Pourquoi on l'a renvoyé",
    takenDown: "Pourquoi on l'a retiré",
    pickAnother: "Choisir une autre vidéo",
    // Under Hidden. `game` is one sentence for a game that is off, a maker who takes no clips, a game for older players and a block, so nobody
    // can tell from it that they were blocked. `else` is for every other reason that isn't theirs to know.
    hidden: {
      game: (game: string) =>
        `${game} n'affiche pas ton clip pour le moment, donc personne d'autre ne le voit. Si ça change, il revient tout seul.`,
      ready: "Ton clip se prépare à nouveau. " + nobodyElse,
      else: nobodyElse,
    },
    // How often, and never who.
    watched: (shown: string) => `Vu ${shown} fois`,
    tapped: (shown: string, n: number) => `${shown} ${n < 2 ? "appui" : "appuis"} sur Jouer`,
    likes: (shown: string) => `${shown} j'aime`,
    see: "Voir dans le fil",
    share: "Partager",
    remove: "Supprimer le clip",
    removed: "Clip supprimé",
    notRemoved: "La suppression n'a pas marché. " + connection,
    // The shared appeal card opens for a sent-back upload or a takedown.
    askAgain: "Demander un réexamen",
    dontAgree: "Pas d'accord ?",
  },

  post: {
    title: "Publier un clip de fan",
    at: (n: number, of: number) => `${n} sur ${of}`,
    back: "Retour",
    next: "Suivant",
    toGame: "Retour au jeu choisi",
    toClip: "Retour à ton clip",
    signIn: "Connecte-toi pour publier un clip de fan",
    age: "Dis-nous d'abord ta date de naissance",
    young: "Tu pourras publier des clips de fan à 18 ans.",
    // A staff pause and an unavailable check. Say when to try again without promising a reopening date.
    closed: "La publication de clips de fan est désactivée pour un moment.",
    rest: "Les clips de fan font une pause. Réessaie demain.",
    limit: {
      going: (n: number) =>
        n === 1
          ? "Tu as 1 clip en route. Attends qu'il soit fini, puis publie le suivant."
          : `Tu as ${clips(n)} en route. Attends que l'un d'eux soit fini, puis publie le suivant.`,
      hour: (n: number) => `Tu as publié ${clips(n)} dans la dernière heure. Fais une pause, puis publie le suivant.`,
      day: (n: number) => `Tu as publié ${clips(n)} aujourd'hui. Réessaie demain.`,
      everyone: "Beaucoup de clips sont arrivés aujourd'hui. Réessaie demain.",
      kept: (n: number) =>
        `Tu as ${fanClips(n)}, et c'est le maximum que tu peux garder. Supprimes-en un pour en publier un autre.`,
    },
    game: {
      title: "C'est quel jeu ?",
      search: "Rechercher un jeu",
      hint: "Cherche le jeu de ton clip.",
      none: (typed: string) => `Aucun jeu ne s'appelle « ${typed} ». Vérifie l'orthographe.`,
      failed: "La recherche n'a pas marché. " + connection,
      played: "Jeux auxquels tu as joué",
      off: "Clips de fan désactivés",
      isOff: (game: string) => `${game} n'accepte pas les clips de fan`,
      isOffLine: (maker: string) => `${maker} a désactivé les clips de fan pour ce jeu.`,
      // For a block and for a game they are too young for. It never says which.
      no: "Tu ne peux pas publier de clip de ce jeu",
      another: "Choisir un autre jeu",
    },
    file: {
      title: (game: string) => `Ajoute ton clip ${de(game)}`,
      again: (game: string) => `Choisis un nouveau clip ${de(game)}`,
      againLine: "Ton texte reste. Le nouveau clip prend la place de l'ancien.",
      line: "Une vidéo montée, depuis ton téléphone ou ton ordinateur, de 15 à 60 secondes. Verticale ou large. Pas de chansons que tu n'as pas faites.",
      pick: "Choisir une vidéo",
      another: "Choisir une autre vidéo",
      sending: "Envoi de ton clip",
      part: (percent: string) => `${percent} envoyés`,
      stop: "Arrêter",
      stopped: "Tu as arrêté, donc rien n'a été envoyé.",
      failed: "Ce n'est pas parti",
      failedLine: connection,
      ready: "C'est prêt",
      shape: { upright: "Vertical", wide: "Large" },
      about: (shape: string, time: string) => `${shape} · ${time}`,
      // How long it is comes in as minutes and seconds, and a 0 isn't said.
      is: (minutes: number, seconds: number) =>
        `Il dure ${[minutes !== 0 && counts(minutes, { one: "# minute", other: "# minutes" }), (minutes === 0 || seconds !== 0) && counts(seconds, { one: "# seconde", other: "# secondes" })].filter(Boolean).join(" ")}`,
      tooLong: `${length} Raccourcis-le, puis choisis-le à nouveau.`,
      tooShort: `${length} Choisis-en un plus long.`,
      unreadable: "On ne peut pas ouvrir cette vidéo",
      unreadableLine:
        "Enregistre-la à nouveau comme vidéo depuis ton téléphone ou ton logiciel de montage, puis choisis-la.",
      tooBig: "Cette vidéo est trop lourde",
      tooBigLine: (most: string) =>
        `Un clip de fan peut faire jusqu'à ${most}. Rends-le plus court ou plus léger, puis réessaie.`,
      // Only in a preview, never on the live site.
      sample: "Seuls les clips d'exemple de Ruken peuvent être envoyés ici.",
      daily: "Tu as ajouté 5 vidéos à ce clip aujourd'hui. Réessaie demain.",
      total: "Tu as ajouté 20 vidéos à ce clip. Supprime-le et recommences-en un.",
    },
    say: {
      title: "Dis quelque chose, si tu veux",
      hint: "Par exemple ce que tu as fait, ou une astuce",
      seen: "Les gens voient ça avec ton clip.",
      left: (n: string, of: string) => `${n} sur ${of} caractères`,
      most: (of: string) => `${of} caractères au plus.`,
      preview: "À quoi il ressemble dans le fil",
      yours: "Ne publie que ce que tu as fait et que tu as le droit de partager.",
      // Under 18. The first is what others see, and the second only while creators can earn.
      young: "Les autres voient ton pseudo avec, et aucune photo de toi.",
      money: "Si ce clip rapporte de l'argent, on ne peut pas te payer avant tes 18 ans.",
      wait: "Ton clip est encore en cours d'envoi. Garde cette page ouverte.",
      send: "Faire vérifier",
      sending: "Envoi…",
      failed: didntSend,
    },
    sent: { title: "Envoyé en vérification", line: `${looks} ${tell}`, another: "En publier un autre" },
  },

  // Linking Twitch or Kick. What they read before they go there is what they say yes to.
  channel: {
    preview: {
      title: (place: string) => `Essayer de connecter ${place}`,
      line: "Choisis une fausse chaîne. Ça reste sur Ruken.",
      no: "Dire non",
      down: "Essayer une panne",
    },
    title: "Connecte ta chaîne",
    line: "On montre ton direct sur Ruken, à côté du jeu auquel tu joues, avec ton nom et combien de personnes regardent.",
    sees: "On y voit seulement ton nom, si tu es en direct, le titre de ton direct et combien de personnes regardent. On ne peut rien publier ni rien changer.",
    link: (place: string) => `Connecter ${place}`,
    opens: (place: string) => `Ouvre ${place} pour que tu donnes ton accord`,
    young: "Tu pourras connecter un direct à 18 ans.",
    asking: (place: string) => `Accepte sur ${place}. On t'attend ici.`,
    cancel: "Annuler",
    linked: (place: string) => `${place} est connecté`,
    unlinked: (place: string) => `${place} est déconnecté`,
    is: {
      none: "Pas connecté",
      linked: "Connecté",
      "on-air": "En direct",
      "not-here": "En direct, pas sur Ruken",
      stopped: "Ne s'affiche pas",
    },
    // Why nothing was linked.
    wrong: {
      failed: (place: string) =>
        `${place} ne s'est pas connecté. Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie, et accepte sur ${place}.`,
      said_no: (place: string) => `Tu as refusé sur ${place}, donc rien n'est connecté.`,
      stale: (place: string) => `Ça a pris trop de temps. Appuie à nouveau sur « Connecter ${place} ».`,
      taken: (place: string) =>
        `Ce compte ${place} est connecté à un autre membre. Connecte-toi à ${place} avec le tien, puis réessaie.`,
      down: (place: string) => `${place} ne répond pas. Réessaie plus tard.`,
      kept: (place: string) => `Tu ne peux pas connecter ce compte ${place} pour le moment.`,
    },
    gone: (place: string) => `On ne trouve plus ton compte ${place}. Connecte-le à nouveau.`,
    // None of their streams show. `reported` is while a person has to look, and `off` once one of their streams was taken down or is being checked: it says no more than that.
    reported: "Quelqu'un a signalé ton direct, donc une personne le regarde d'abord.",
    off: "Tes directs ne s'affichent pas sur Ruken pour le moment.",
    offLine: tell,
    unlink: {
      go: "Déconnecter",
      ask: (place: string) => `Déconnecter ${place} ?`,
      line: "Tes directs ne s'affichent plus sur Ruken. Tu peux reconnecter ton compte quand tu veux.",
      keeps:
        "On le masque maintenant et on le supprime après 7 jours. Si une personne doit encore regarder un de tes directs, on le garde jusqu'à ce qu'elle l'ait fait.",
      stay: "Garder connecté",
      failed: (place: string) => `${place} ne s'est pas déconnecté. ${connection}`,
    },
  },

  // A post in the feed, on its own address and in the lists of what you liked, saved and reposted.
  feed: {
    fanClip: "Clip de fan",
    live: "DIRECT",
    liveNow: "En direct",
    more: "plus",
    less: "moins",
    who: (name: string) => `La page ${de(name)}. C'est ${name} qui a fait ça, pas l'auteur du jeu.`,
    watching: ((shown, n) => `${shown} ${n < 2 ? "regarde" : "regardent"}`) as Counted,
    watchingSaid: ((shown, n) =>
      `En direct, ${shown} ${n < 2 ? "personne regarde" : "personnes regardent"}`) as Counted,
    ago: agoIn("fr", "à l'instant"),
    was: (name: string, place: string) => `${name} était en direct sur ${place}`,
    ended: (ago: string) => `terminé ${ago}`,
    watch: "Regarder ici",
    watchOn: (place: string) => `Regarder sur ${place}`,
    openOn: (place: string) => `Ouvrir sur ${place}`,
    // What a shared link shows. Never whose it is.
    preview: { clip: "Un clip de fan sur Ruken", stream: "Un direct sur Ruken" },
    // Under More. Both of the last two are one press: it hides everything they post from this person's feed.
    report: { clip: "Signaler ce clip", stream: "Signaler ce direct" },
    notForMe: "Pas pour moi",
    stop: {
      clip: (name: string) => `Ne plus montrer les clips ${de(name)}`,
      stream: (name: string) => `Ne plus montrer les directs ${de(name)}`,
    },
    stopLine: "Ses clips et ses directs ne s'afficheront plus dans ton fil.",
    stopped: (name: string) => `Tu ne verras plus les clips ni les directs ${de(name)} dans ton fil.`,
    gone: "Celui-ci n'est plus en ligne.",
  },

  // Watch here. Nothing of Twitch's loads before the first press.
  viewer: {
    title: (name: string) => `${name}, en direct`,
    on: (place: string) => `En direct sur ${place}`,
    wasOn: (place: string) => `Était en direct sur ${place}`,
    back: "Retour au fil",
    first: (place: string) => `C'est ${place} qui diffuse ça, et ${place} peut garder des cookies sur ton appareil.`,
    loading: "Chargement du direct",
    narrow: "Tourne ton téléphone sur le côté pour regarder ici.",
    wont: "Ce direct ne se lit pas",
    wontLine: connection,
    over: (name: string) => `Le direct ${de(name)} est terminé`,
    overLine: (game: string) => `Merci d'avoir regardé. ${game} t'attend, juste là.`,
    play: (game: string) => `Jouer à ${game}`,
  },

  // The rest of the card is `report`, in ../fr.ts, without its last line. `child` hides the post until a person has looked, and the card doesn't say so.
  report: {
    clip: "Signaler ce clip de fan",
    stream: "Signaler ce direct",
    aboutClip: (name: string, game: string) => `clip de fan par ${name} · jeu : ${game}`,
    aboutStream: (name: string, place: string, game: string) => `${name}, en direct sur ${place} · joue à ${game}`,
    // The keys are the words of `CreatorReport.reason`.
    reasons: {
      clip: {
        other_game: "Ce n'est pas ce jeu",
        child: "Ça pourrait nuire à un enfant",
        not_for_kids: "Ce n'est pas pour les enfants",
        hateful: "C'est méchant ou haineux",
        scam: "C'est une arnaque ou ça demande des mots de passe",
        copied: "C'est le clip de quelqu'un d'autre",
        other: "Autre chose",
      },
      stream: {
        other_game: "Ce n'est pas ce jeu",
        child: "Ça pourrait nuire à un enfant",
        not_for_kids: "Ce n'est pas pour les enfants",
        hateful: "C'est méchant ou haineux",
        scam: "C'est une arnaque ou ça demande des mots de passe",
        copied: "C'est le direct de quelqu'un d'autre",
        other: "Autre chose",
      },
    },
    // Their first report was answered, and they say a second time that it could harm a child.
    told: "Tu nous as déjà dit que ça pourrait nuire à un enfant. On est en train de regarder.",
    secret: "On ne dit jamais à cette personne que c'était toi.",
    there: (place: string) => `Signale-le aussi sur ${place}`,
    thereLine: (place: string) => `Seul ${place} peut arrêter un direct.`,
  },

  // On a game's page. `both`, `clips` and `streams` are as on the tile above.
  game: {
    title: { both: "Clips de fan et directs", clips: "Clips de fan", streams: "Directs" },
    none: "Pas encore de clips de fan",
    first: "Publie le premier.",
    noStreams: "Personne n'est en direct pour le moment.",
    post: "Publier un clip de fan",
    mine: {
      both: "Les clips de fan et les directs sont activés pour ton jeu.",
      clips: "Les clips de fan sont activés pour ton jeu.",
      streams: "Les directs sont activés pour ton jeu.",
    },
    mineOff: {
      both: "Les clips de fan et les directs sont désactivés pour ton jeu.",
      clips: "Les clips de fan sont désactivés pour ton jeu.",
      streams: "Les directs sont désactivés pour ton jeu.",
    },
    change: "Changer",
  },

  // On someone's page. `own` is what they read on their own.
  profile: {
    clips: "Clips de fan",
    streams: "Directs",
    noClips: "Pas encore de clips de fan",
    noClipsLine: "Les clips de fan s'affichent ici.",
    live: (place: string) => `En direct sur ${place}`,
    playing: (game: string) => `Joue à ${game}`,
    notLive: "Pas en direct pour le moment",
    opens: (place: string) => `Ouvre ${place}`,
    own: {
      row: "Studio de créateur",
      rowLine: "Tes clips de fan",
      none: "Pas encore de directs connectés",
      noneLine: "Connecte Twitch ou Kick pour les afficher ici.",
      link: "Connecter Twitch ou Kick",
      change: "Connecter ou déconnecter",
      line: "Les directs de jeux Ruken s'affichent dans le fil tant qu'ils sont en cours.",
    },
    mute: "Masque ses clips de fan et ses directs dans ton fil.",
    muted: "Ses clips de fan et ses directs ne s'afficheront plus dans ton fil.",
  },

  // The card on a game's page in Studio. One switch does both, and while only one is open its words speak of nothing else.
  maker: {
    title: "Dans le fil",
    music: "Désactive ça si la musique de ton jeu ne peut pas être partagée.",
    up: (n: number) =>
      n === 0 ? "Encore aucun." : counts(n, { one: "# clip est en ligne.", other: "# clips sont en ligne." }),
    away: (game: string) => `Masqués tant que ${game} est hors de Ruken.`,
    off: "Désactiver",
    stay: "Laisser activés",
    failed: "Ça ne s'est pas enregistré. " + connection,
    both: {
      title: "Clips de fan et directs",
      on: (game: string) =>
        `Les membres peuvent publier des clips ${de(game)} et y jouer en direct. Notre IA vérifie d'abord chaque clip.`,
      isOff:
        "Désactivé. Les clips de fan sont masqués et les directs ne s'affichent pas. Réactive-les et ils s'affichent à nouveau.",
      ask: "Désactiver les clips de fan et les directs ?",
      hidden: (n: number) =>
        `Désactivé. ${n === 1 ? "Le clip est masqué" : `Les ${counts(n, { other: "#" })} clips sont masqués`} et les directs ne s'affichent pas. Réactive-les et ils s'affichent à nouveau.`,
      line: (game: string) =>
        `Personne ne peut publier de nouveaux clips ${de(game)}, ceux déjà en ligne sont masqués, et ses directs ne s'affichent plus. Réactive-les quand tu veux et ils s'affichent à nouveau.`,
    },
    clips: {
      title: "Clips de fan",
      on: (game: string) => `Les membres peuvent publier des clips ${de(game)}. Notre IA vérifie d'abord chacun d'eux.`,
      isOff: "Désactivé. Les clips de fan sont masqués. Réactive-les et ils s'affichent à nouveau.",
      ask: "Désactiver les clips de fan ?",
      line: (game: string) =>
        `Personne ne peut publier de nouveaux clips ${de(game)}, et ceux déjà en ligne sont masqués. Réactive-les quand tu veux et ils s'affichent à nouveau.`,
    },
    streams: {
      title: "Directs",
      on: (game: string) =>
        `Les membres peuvent jouer à ${game} en direct sur Twitch ou Kick, et ça s'affiche sur Ruken.`,
      isOff: "Désactivé. Les directs ne s'affichent pas. Réactive-les et ils s'affichent à nouveau.",
      ask: "Désactiver les directs ?",
      line: (game: string) =>
        `Les directs ${de(game)} ne s'affichent plus sur Ruken. Réactive-les quand tu veux et ils s'affichent à nouveau.`,
    },
    // To every maker with a game, before anybody can post.
    told: {
      title: "Les clips de fan arrivent sur tes jeux",
      line: "Les membres pourront publier de courts clips de tes jeux. C'est activé pour chaque jeu, et tu peux le désactiver sur la page du jeu dans le Studio.",
    },
  },

  // A row in the inbox. The keys are the words of `CreatorNotice.kind`. `streams_stopped` never says why.
  notice: {
    shown: "Ton clip de fan est dans le fil.",
    sent_back: "On n'a pas pu mettre ton clip de fan dans le fil.",
    failed: "On n'a pas pu utiliser ton clip de fan.",
    taken_down: "Ton clip de fan a été retiré.",
    streams_stopped: "Tes directs ne s'affichent pas sur Ruken pour le moment.",
    streams_on: "Tes directs s'affichent à nouveau sur Ruken.",
    of: (game: string) => `Ton clip ${de(game)}`,
  },
} satisfies CreatorsWords;
