import { words as maker } from "../maker/fr.ts";
import { words as joining } from "../joining/fr.ts";
import type { HelpWordsShape } from "./shape.ts";

const clips = [maker.studio.play, maker.media.clipsFull, maker.media.types, maker.media.videoSize, maker.media.rules];
const code = "Ruken ne te demande jamais ton code. Ne le donne à personne.";
const signIn = { label: "Se connecter", href: "/sign-in" };
const studio = { label: "Ouvrir le Studio", href: "/make" };
const settings = { label: "Ouvrir les Réglages", href: "/settings" };
const first = "Ruken est l'endroit où les gens trouvent des jeux web et y jouent. Voici comment y mettre le tien.";
const record = "Joue à ton jeu pendant que ton téléphone ou ton ordinateur enregistre l'écran.";

// Words in « » are buttons as they read in French. The game engines' menus stay in English, as in the engines' own guides.
export const words = {
  locale: "fr",
  privacy: "Lire ce qu'on garde sur toi",
  title: "Comment peut-on t'aider ?",
  search: "Rechercher dans l'aide",
  often: "Questions fréquentes",
  none: "Aucun résultat pour cette recherche",
  reset: "Retour aux sujets",
  more: "En savoir plus",
  topics: {
    "signing-in": "Connexion",
    playing: "Jouer",
    buying: "Achats et abonnement",
    making: "Créer des jeux",
    safety: "Ta sécurité",
  },
  pay: "Voir comment on paie les auteurs",
  home: "Aller à l'aide",
  missing: "On ne trouve pas cette réponse",
  moved: "Elle a peut-être changé de place. Cherche dans l'aide ou choisis un sujet.",
  /** Only where the help chat is open. */
  ask: {
    title: "Ça coince encore ?",
    line: "Demande à Ruken. Notre assistant répond d'abord, et une personne prend le relais si tu en as besoin.",
    button: "Demander à Ruken",
  },
  changed: (day: string) => "Dernière mise à jour : " + day,
  answers: {
    acode: {
      title: "Je n'ai pas reçu mon code",
      lines: [
        "Vérifie que l'e-mail est le bon.",
        "Si on l'a envoyé par e-mail, regarde dans tes spams ou courriers indésirables.",
        "Appuie sur « Renvoyer ».",
      ],
      note: code,
      action: signIn,
    },
    aforgot: {
      title: "J'ai oublié mon mot de passe",
      lines: [
        "Sur la page de connexion, appuie sur « Mot de passe oublié ? »",
        "Saisis ton e-mail, et on t'envoie un code.",
        "Saisis le code, puis choisis un nouveau mot de passe.",
      ],
      note: code,
      action: signIn,
    },
    atries: {
      title: "Ruken dit que j'ai fait trop d'essais",
      lines: ["Attends un peu, puis réessaie.", "Avant de demander un code, vérifie que l'e-mail est le bon."],
      note: "Ça protège ton compte des gens qui essaient de deviner.",
      action: signIn,
    },
    anewnum: {
      title: "J'ai un nouveau numéro de téléphone",
      lines: [
        "Utilise un téléphone ou un ordinateur où ton compte est encore ouvert.",
        "Ouvre les Réglages, puis « Numéro de téléphone ».",
        "Saisis ton mot de passe, puis ton nouveau numéro et le code qu'on y envoie par SMS.",
      ],
      note: "On envoie aussi un SMS à ton ancien numéro pour signaler le changement.",
      action: settings,
    },
    anemail: {
      title: "Me connecter avec mon e-mail",
      lines: [
        "Ouvre les Réglages, puis « E-mail ».",
        "Saisis ton mot de passe, puis ton e-mail et le code qu'on y envoie.",
        "Ensuite, connecte-toi avec ton e-mail.",
      ],
      note: "Tu as rejoint Ruken avec un numéro de téléphone ? Sur « Se connecter », appuie d'abord sur « J'ai rejoint Ruken avec un numéro de téléphone ». Ajoute ensuite ton e-mail.",
      action: settings,
    },
    "account-paused": {
      title: "Mon compte est en pause",
      lines: [
        "Tu ne peux pas utiliser ton compte pour le moment. Ouvre Ruken pour voir pourquoi, et le jour où ça se termine.",
        "Il se rouvre tout seul ce jour-là. Tu n'as rien à faire.",
        "Ce que tu as créé reste en place.",
        "Tu penses qu'on s'est trompés ? Appuie sur « Demander un réexamen ».",
      ],
    },
    "get-into-ruken": {
      title: "Comment entrer sur Ruken ?",
      lines: [
        "Ruken est en bêta privée. Il te faut donc une invitation pour créer un compte.",
        "Appuie sur « Rejoindre la liste d'attente » et laisse tes coordonnées. On t'envoie une invitation quand c'est ton tour.",
        "Tu as une invitation ? Ouvre son lien et inscris-toi là.",
        "En attendant, tu peux regarder les clips du fil.",
      ],
      action: { href: "/sign-up", label: "Rejoindre la liste d'attente" },
    },
    "report-something": {
      title: "Comment faire un signalement ?",
      lines: [
        "Pour un jeu : ouvre sa page et appuie sur « Signaler ce jeu ». Pendant que tu joues, ouvre le menu et appuie sur « Signaler un problème ».",
        "Pour une page : ouvre-la, appuie sur « Plus », puis sur « Signaler cette page ».",
        "Choisis ce qui ne va pas, puis appuie sur « Envoyer le signalement ».",
        "On ne dit jamais à personne qui a fait un signalement.",
        "Pas de compte ? Tu peux aussi nous écrire avec le bouton ci-dessous.",
      ],
      note: "Si quelqu'un est en danger en ce moment, appelle d'abord le numéro d'urgence de ton pays.",
      action: { href: "/contact", label: "Contacter Ruken" },
    },
    "block-someone": {
      title: "Comment bloquer ou masquer quelqu'un ?",
      lines: [
        "Ouvre sa page et appuie sur « Plus ».",
        "Appuie sur « Bloquer », ou sur « Masquer » si tu veux juste moins voir cette personne. Elle n'est pas prévenue.",
        "Pour annuler, ouvre les Réglages, puis « Personnes ».",
      ],
    },
    "got-a-warning": {
      title: "J'ai reçu un avertissement",
      lines: [
        "Un avertissement veut dire que quelque chose que tu as publié enfreint les règles de la maison. Notre message dit quoi et pourquoi.",
        "Rien n'est en pause pour l'instant. La prochaine fois, ton compte est en pause 7 jours, puis 30. Ensuite, il peut être fermé définitivement.",
        "Chacun cesse de compter au bout d'un an.",
        "Tu penses qu'on s'est trompés ? Appuie sur « Demander un réexamen » dans le message. Tu peux le faire une fois.",
      ],
      action: { href: "/rules", label: "Lire les règles de la maison" },
    },
    "delete-my-account": {
      title: "Comment supprimer mon compte ?",
      lines: [
        "Ouvre les Réglages et appuie sur « Supprimer mon compte ».",
        "Tu as 14 jours pour changer d'avis. Reconnecte-toi avant la fin pour le garder.",
        "Après, ton compte disparaît pour de bon, et on ne peut pas le récupérer.",
      ],
      action: settings,
    },
    astart: {
      title: "Un jeu ne démarre pas",
      lines: [
        "Vérifie ton Wi-Fi ou tes données mobiles.",
        "Appuie sur « Réessayer ».",
        "S'il ne démarre toujours pas, appuie sur « Prévenir son auteur ».",
      ],
      action: { href: "/feed", label: "Aller au fil" },
    },
    "not-out-yet": {
      title: "Comment jouer à un jeu qui n'est pas encore sorti ?",
      lines: [
        "Sa page dit quand il sort. Appuie sur « Liste de souhaits », et on te prévient à sa sortie.",
        "Certains auteurs laissent essayer leur jeu en avance. Si tu vois « Demander à tester », appuie dessus. Si l'auteur te choisit, on te prévient et tu joues avant tout le monde.",
        "Tout ce que tu as mis dans ta liste de souhaits ou demandé à tester est dans ta Bibliothèque de jeux, sur Toi.",
      ],
    },
    apad: {
      title: "Comment utiliser une manette ?",
      lines: [
        "Connecte-la à ton téléphone, ta tablette ou ton ordinateur.",
        "Appuie sur n'importe quel bouton. Un anneau montre ce que tu vas choisir.",
        "Appuie sur le petit bouton en forme de manette pour voir à quoi sert chaque bouton.",
      ],
    },
    "what-does-ruken-cost": {
      title: "Combien coûte Ruken ?",
      lines: [joining.beta, joining.price],
      action: { href: "/join", label: joining.title },
    },
    mblack: {
      title: "Mon jeu affiche un écran noir",
      lines: [
        "Ouvre le Studio, puis ton jeu. Sous « Essaie-le d'abord », appuie sur « Jouer ».",
        "Vérifie qu'index.html est à la racine du dossier que tu as choisi.",
        "Vérifie les noms de fichiers dans index.html. Enlève la barre oblique au début d'un nom comme /game.js.",
      ],
      action: studio,
    },
    msent: {
      title: "Pourquoi mon jeu a-t-il été renvoyé ?",
      lines: [
        "Ouvre le Studio, puis ton jeu. Le mot dit ce qu'il faut corriger.",
        "Corrige ce qui est marqué en rouge.",
        "Reviens à ton jeu et appuie sur « Renvoyer ».",
      ],
      action: studio,
    },
    "why-we-check-games": {
      title: maker.rooms.whyCheck,
      lines: [
        "Une personne joue à chaque jeu avant sa sortie. On veut que les joueurs aient le jeu qu'ils ont vu sur sa page.",
        "On vérifie qu'il démarre, que c'est un jeu, qu'il correspond à sa page et qu'il ne contient rien que les conditions interdisent.",
        "Pour un nouveau jeu, regarde dans le Studio quel est le prochain jour de décision. " + maker.checks.decisions,
        "Ouvre ton jeu dans le Studio pour voir le résultat. S'il est accepté, il peut être mis en ligne. Si on le renvoie, on dit pourquoi, pour que tu puisses le corriger et le renvoyer.",
      ],
      action: studio,
    },
    // Only where somebody can be paid (src/features/pages/help/articles.ts).
    mpaid: {
      title: "Quand est-ce qu'on me paie ?",
      lines: [
        "Une fois par mois, à partir du 15, pour le mois d'avant. Si les banques sont fermées ce jour-là, on paie à partir du prochain jour où elles sont ouvertes.",
        "Ajoute une banque ou un portefeuille USDC avant le 10, dans le Studio, sous « Argent ». La première fois, il y a aussi une vérification d'identité et un formulaire fiscal.",
        "On paie dès qu'on te doit 25 $US. En attendant, ton argent reste là et s'accumule.",
        "Ton relevé montre d'où vient l'argent, ligne par ligne.",
      ],
      note: "On ne peut pas encore payer les personnes de moins de 18 ans. Leur argent est en sécurité.",
      action: { label: "Ouvrir Argent", href: "/studio/money" },
    },
    "how-the-feed-works": {
      title: "Comment marche le fil",
      lines: ["Voici comment Ruken choisit les jeux que tu vois."],
    },
    "get-your-game-on-ruken": { title: "Mets ton jeu sur Ruken", lines: [first], action: studio },
    "try-it-early": {
      title: "Faire essayer mon jeu en avance",
      lines: [
        "À « Quand pourra-t-on y jouer ? », choisis « Un jour que je choisis ». On vérifie d'abord ton jeu, et il sort tout seul ce jour-là.",
        "D'ici là, ouvre le Studio, puis ton jeu, puis Testeurs. Envoie le lien, ou laisse les joueurs demander.",
        "Quand quelqu'un demande, réponds là. On prévient les personnes à qui tu dis oui.",
        "Le test se termine dès que ton jeu sort.",
      ],
      action: studio,
    },
    github: {
      title: "Mets ton jeu sur GitHub",
      lines: ["GitHub est un site gratuit qui garde les fichiers de ton jeu. Ruken copie ton jeu à partir de là."],
      action: { href: "https://github.com/new", label: "Créer un dépôt sur GitHub" },
    },
    "ruken-kit": {
      title: "Mettre ton jeu en pause et couper son son avec Ruken",
      lines: [
        "Le kit Ruken est un petit script. Il dit à ton jeu quand s'arrêter et quand couper le son.",
        "Mets la première ligne ci-dessous dans index.html, avant le script de ton jeu.",
        "Mets les autres lignes dans ton jeu, et complète ce qui l'arrête et ce qui coupe le son.",
        "Ouvre le Studio, puis ton jeu. Sous « Essaie-le d'abord », appuie sur « Jouer ». Mets en pause : ton jeu devrait s'arrêter.",
      ],
      note: "Ton jeu marche même si le kit ne charge pas.",
      action: studio,
    },
    terminal: {
      title: "Envoyer ton jeu depuis un terminal",
      lines: [
        "Installe Node 22 ou plus récent depuis nodejs.org. C'est gratuit.",
        "Lance la première ligne ci-dessous. Ton navigateur s'ouvre. Appuie sur « Oui », une seule fois.",
        "Lance la deuxième ligne avec le nom de ton jeu. Elle te répond avec son adresse sur Ruken.",
        "Lance la troisième ligne avec cette adresse et ton propre fichier .zip. index.html doit être à sa racine.",
        "Lance npx @ruken/cli help all pour voir tout ce qu'un terminal peut faire d'autre.",
      ],
      note: "Tu peux retirer l'accès d'un ordinateur quand tu veux, sur ruken.io/me/computers.",
      action: studio,
    },
    "record-screen": { title: "Enregistre ton écran", lines: [record, ...clips] },
    // What each engine needs was read in its makers' own pages in December 2026.
    "web-game": {
      title: "Mettre un jeu web sur Ruken",
      lines: [
        "Fait avec Three.js, PixiJS, Phaser ou ton propre code ? Lance le build de ton projet. Dans beaucoup de projets, c'est npm run build.",
        "Ouvre le dossier qu'il crée, souvent appelé dist. Vérifie qu'index.html est à sa racine.",
        'Regarde dans index.html. Les noms de fichiers ne doivent pas commencer par une barre oblique. Avec Vite, mets base: "./" dans vite.config.js et relance le build.',
      ],
      action: studio,
    },
    godot: {
      title: "Mettre un jeu Godot sur Ruken",
      lines: [
        "Dans Godot 4, ouvre Project, puis Export. Appuie sur Add et choisis Web. Si Godot demande des modèles d'exportation (export templates), laisse-le les télécharger.",
        "Laisse Thread Support et Extensions Support désactivés.",
        "Appuie sur Export Project. Crée un nouveau dossier vide et enregistres-y le jeu sous le nom index.html. Ne renomme pas les fichiers ensuite.",
      ],
      action: studio,
    },
    unity: {
      title: "Mettre un jeu Unity sur Ruken",
      lines: [
        "Dans Unity 6, ouvre File, puis Build Profiles. Choisis Web et appuie sur Switch Platform. Dans les versions plus anciennes, c'est Build Settings et WebGL.",
        "Web n'y est pas ? Ouvre Unity Hub et ajoute Web Build Support à ta version d'Unity.",
        "Appuie sur Build et choisis un nouveau dossier vide. Unity y met index.html, Build et TemplateData. Garde-les ensemble.",
      ],
      action: studio,
    },
    gamemaker: {
      title: "Mettre un jeu GameMaker sur Ruken",
      lines: [
        "Dans GameMaker, appuie sur le bouton de cible en haut à droite et choisis HTML5. Celui qui s'appelle GX est différent et ne marchera pas ici.",
        "Ouvre Build, puis Create Executable. Enregistre-le en zip.",
        "Ouvre le zip et mets tout son contenu dans un nouveau dossier vide. Vérifie qu'index.html y est.",
      ],
      action: studio,
    },
    bevy: {
      title: "Mettre un jeu Bevy sur Ruken",
      lines: [
        "Pour le web, les jeux Bevy se compilent avec Bevy CLI, un outil créé par la communauté Bevy. Installe-le d'abord.",
        "Ouvre un terminal dans le dossier de ton jeu et lance la commande ci-dessous.",
        "Ton jeu est dans target/bevy_web, dans un dossier à son nom. Vérifie qu'index.html est à sa racine.",
      ],
      action: studio,
    },
    unreal: {
      title: "Mettre un jeu Unreal sur Ruken",
      lines: [
        "Il te faut Unreal Engine 5.9 ou plus récent, sur Windows. Sa version web est nouvelle. Installe-la d'abord avec le guide d'Epic, en lien ci-dessous.",
        "Fait uniquement avec des Blueprints ? Ajoute d'abord une classe C++, sous Tools, New C++ Class. Sans elle, Unreal ne peut pas l'exporter pour le web.",
        "Ouvre Platforms, puis Package Project. Sous Package For, choisis Wasm. Sous Build Configuration, choisis Shipping.",
        "Dans le même menu, appuie sur Package Project et choisis un dossier vide. Ton jeu est le dossier appelé Wasm qui se trouve dedans.",
        "Fais un .zip de ce dossier Wasm. Laisse de côté celui qui s'appelle Wasm-Debug.",
      ],
      note: "Tu as un jeu plus ancien, exporté en HTML5 par Unreal 4 ? S'il s'ouvre à partir d'un index.html et qu'aucun fichier ne dépasse 50 Mo, il peut marcher aussi.",
      action: studio,
    },
  },
  /** The guides for each engine share their ending, and each says what tends to go wrong with it. */
  engines: {
    title: "Fait avec un moteur de jeu ?",
    then: "Ensuite, mets-le sur Ruken",
    ship: [
      "Fais un .zip de tout le contenu de ce dossier, avec index.html tout en haut.",
      "Dans le Studio, quand on te demande où sont les fichiers de ton jeu, choisis « Sur mon ordinateur ». Ensuite, choisis le .zip. Ton jeu est sur GitHub ? Choisis plutôt « Sur GitHub », puis ton projet et le dossier qui contient index.html.",
      "Sous « Essaie-le d'abord », appuie sur « Jouer ».",
    ],
    /** Unreal's files are too big for GitHub. */
    zip: [
      "Dans le Studio, quand on te demande où sont les fichiers de ton jeu, choisis « Sur mon ordinateur ». Ensuite, choisis le .zip.",
      "Sous « Essaie-le d'abord », appuie sur « Jouer ». Utilise Chrome ou Edge sur un ordinateur.",
    ],
    zipSize:
      "Pour un jeu Unreal, Ruken accepte des fichiers de 200 Mo au plus chacun. Le jeu entier peut faire jusqu'à 500 Mo, en 1 500 fichiers au plus.",
    size: "Ruken accepte des fichiers de 50 Mo au plus chacun. Le jeu entier peut faire jusqu'à 500 Mo, en 1 500 fichiers au plus.",
    fixes: "S'il ne démarre pas",
    fix: {
      "web-game": [
        "Un écran noir veut souvent dire que le jeu ne trouve pas un fichier. Un nom comme /game.js devrait être game.js.",
        "Envoie le dossier que crée ton build, pas celui de ton code source.",
      ],
      godot: [
        "Vérifie que Thread Support et Extensions Support sont désactivés, puis exporte à nouveau. Ruken ne peut pas faire tourner un jeu qui en a besoin.",
        "Dans Project Settings, utilise le moteur de rendu Compatibility. C'est celui qui marche sur le web.",
        "Les jeux écrits en C# ne peuvent pas encore avoir de version web dans Godot 4.",
      ],
      unity: [
        "Dans Player Settings, désactive native C/C++ multithreading, puis relance le build. Ruken ne peut pas faire tourner un jeu qui en a besoin.",
        "Vérifie que le dossier Build est bien venu avec index.html.",
      ],
      gamemaker: [
        "Vérifie que index.html est tout en haut de ton .zip, pas dans un autre dossier.",
        "N'utilise pas show_message. Sa fenêtre ne s'ouvre pas sur Ruken.",
      ],
      bevy: [
        "Vérifie que tu as compilé avec --bundle. Ça met index.html et ton dossier assets ensemble.",
        "Un fichier dépasse 50 Mo ? Désactive les fonctions de Bevy que ton jeu n'utilise pas, puis recompile.",
      ],
      unreal: [
        "Seuls Chrome et Edge peuvent le faire tourner, et il marche mieux sur un ordinateur. Dans Safari et Firefox, Ruken dit aux joueurs quel navigateur utiliser.",
        "Il commence au mauvais niveau ? Dans Project Settings, ouvre Maps & Modes et règle Game Default Map.",
      ],
    },
    install: { label: "Installer Bevy CLI", href: "https://thebevyflock.github.io/bevy_cli/cli/install.html" },
    epic: {
      label: "Lire le guide d'Epic",
      href: "https://dev.epicgames.com/documentation/en-us/unreal-engine/packaging-your-project-for-webassembly",
    },
    command: "bevy build --release web --bundle",
  },
  feed: [
    {
      title: "Comment il marche aujourd'hui",
      lines: [
        "Tout le monde voit le même fil.",
        "Chaque nouveau jeu a droit à un départ équitable. Les nouveaux jeux passent vers le haut pour être vus. Les bons jeux montent parce que des gens y jouent.",
        "Seules les vraies parties comptent. Le jeu est à l'écran et tu l'utilises. Un jeu laissé dans un onglet caché n'ajoute rien.",
        "Un auteur qui joue à son propre jeu n'ajoute rien. L'équipe de Ruken non plus.",
        "Les jeux à égalité échangent leurs places d'un jour à l'autre.",
        "Quand tu as vu tous les jeux, le fil recommence. Tant que Ruken n'en a qu'un, il s'arrête après celui-là.",
        "Les jeux faits pour les adultes ne sont pas dans le fil.",
        "Pour les auteurs. Tu peux ajouter plus d'un clip pour un jeu. Si des gens regardent ton clip mais n'appuient pas sur Jouer, on te le dira. Dans le Studio, « Chiffres » montre le clip qui donne envie de jouer au plus de gens.",
        "Ce qu'on garde pour nous. On garde les chiffres exacts pour nous, pour que personne ne puisse tricher avec le fil.",
      ],
    },
    {
      title: "Ce qu'on ne fait jamais",
      lines: [
        "Personne ne peut payer pour faire monter un jeu dans le fil. Payer plus n'ajoute rien.",
        "Ruken n'a pas de pub.",
        "On ne vend pas tes données.",
        "Tous les chiffres qu'on montre, comme les parties et les j'aime, viennent de vraies personnes.",
      ],
    },
  ],
  helper: "Laisse un assistant IA s'en charger",
  copy: "Copier la consigne",
  read: "Lire la consigne",
  copied: "C'est copié. Colle-la dans ton assistant IA.",
  manual:
    "Si tu n'arrives pas à la copier, ouvre « Lire la consigne », puis sélectionne le texte et copie-le toi-même.",
  intro:
    "Tu utilises un assistant IA pour coder ? Copie ceci et colle-le dedans. Il prépare ton jeu pour l'envoi. Ensuite, il te dit ce qu'il reste à faire sur Ruken.",
  prompt: [
    "Aide-moi à mettre mon jeu sur Ruken (ruken.io). Ruken est un site où les gens trouvent des jeux web et y jouent. Il prend un jeu dans un fichier .zip ou depuis GitHub, et le fait tourner dans un navigateur web, sur téléphone et sur ordinateur.",
    "Prépare mon jeu pour l'envoi. Ne change pas la façon dont on y joue. Demande-moi avant de supprimer quoi que ce soit ou de le publier.",
    "Fais tourner le jeu dans un navigateur web, à partir d'un fichier appelé index.html. S'il a été fait avec un moteur de jeu, exporte-le pour le web (HTML5 ou WebGL).",
    "Fais en sorte qu'il marche sur téléphone (écran tactile, plus haut que large) et sur ordinateur (souris et clavier, écran plus large que haut). Il doit s'adapter à la fenêtre, quelle que soit sa taille.",
    "Mets index.html à la racine du dossier du jeu. Utilise des chemins relatifs comme game.js. N'utilise que de vrais fichiers, sans liens ni Git LFS. Dis-moi quels sites web le jeu utilise, pour des scripts, des polices ou autre chose.",
    "Fais un .zip du jeu, avec index.html tout en haut. Si le jeu est déjà sur GitHub, dis-moi plutôt le nom du dépôt, sa branche et le dossier qui contient index.html.",
    "Aide-moi à enregistrer des clips de mon jeu. " + clips.join(" ") + " " + maker.questions.pictures,
    "Quand tu as fini, dis-moi comment terminer dans un navigateur : me connecter sur ruken.io, ouvrir le Studio sur ruken.io/make, appuyer sur « Ajouter un jeu », répondre aux questions, essayer le jeu, lire le contrat des auteurs et appuyer sur « Faire vérifier ».",
  ].join("\n\n"),
  need: "Ce qu'il te faut",
  needs: [
    "Ton jeu, qui tourne dans un navigateur web. Il démarre à partir d'un fichier appelé index.html.",
    "Ton jeu dans un fichier .zip, ou sur GitHub.",
    "Un clip de ton jeu en action. Les clips verticaux sont pour les téléphones et les larges pour les ordinateurs.",
    maker.questions.pictures,
    ...clips,
  ],
  steps: "Étape par étape",
  guide: [
    {
      title: "1. Rejoins Ruken",
      lines: [
        "Rejoins Ruken avec ton e-mail. On t'envoie un code pour vérifier que c'est toi. Tu as déjà un compte ? Connecte-toi.",
      ],
    },
    {
      title: "2. Ajoute ton jeu",
      lines: [
        "Ouvre le Studio. Donne un nom à ton studio et appuie sur « Ajouter un jeu ».",
        "Donne à ton jeu un nom et une ligne de description. Ensuite, ajoute ses fichiers. Ils sont sur ton ordinateur ? Choisis un .zip avec index.html tout en haut. Ils sont sur GitHub ? Connecte-le, choisis ton projet et dis à Ruken quelle branche et quel dossier contiennent index.html.",
        "Ajoute des clips et des images, parle de ton jeu aux joueurs et choisis son genre. Dis comment on y joue, quels sites web il utilise et ce qu'il contient. Aucun jeu ne peut avoir de pornographie, de jeux d'argent ni de pub.",
        "Choisis quand on pourra y jouer. Pour le faire essayer en avance, ouvre Testeurs dans ton jeu et envoie le lien.",
      ],
    },
    {
      title: "3. Vérifie-le, puis envoie-le",
      lines: [
        "Sous « Essaie-le d'abord », appuie sur « Jouer ». Vérifie tes réponses. La première fois, lis le contrat des auteurs et appuie sur « Je suis d'accord ». Appuie sur « Faire vérifier ».",
      ],
    },
    {
      title: "4. Attends qu'une personne regarde",
      lines: [
        "Une personne vérifie chaque jeu. La page de ton jeu dans le Studio dit quand tu auras une réponse. Si on le renvoie, elle dit ce qu'il faut corriger. Corrige, puis renvoie-le.",
      ],
    },
    {
      title: "5. Les joueurs le trouvent",
      lines: [
        "Une fois en ligne, ton jeu a son propre lien, comme ruken.io/g/your-game. Appuie sur « Voir sur Ruken » pour l'avoir.",
      ],
    },
  ],
  // Step 4 once Ruken's AI looks at a game first (src/features/pages/check.ts).
  aiFirst: {
    title: "4. Attends la réponse",
    lines: [
      "Notre IA regarde d'abord et n'écarte que les cas évidents, comme un jeu qui ne démarre pas ou qui contient de la pub. Une personne joue à tout le reste. La page de ton jeu dans le Studio dit quand tu auras une réponse. Si on le renvoie, elle dit ce qu'il faut corriger. Corrige, puis renvoie-le.",
    ],
  },
  later: "Le modifier plus tard",
  change:
    "Ouvre ton jeu dans le Studio pour modifier ce que tu veux. Une personne vérifie le changement, et les joueurs gardent l'ancienne version pendant que tu attends. Tu peux retirer ton jeu de Ruken à tout moment.",
  fixes: "Si Ruken n'arrive pas à démarrer ton jeu",
  fix: [
    maker.gameFiles.noFolder,
    maker.gameFiles.noIndex,
    "Remplace les liens et les fichiers stockés avec Git LFS par les fichiers eux-mêmes.",
  ],
  github: [
    "Crée un compte gratuit sur GitHub.",
    "Crée un nouveau dépôt (repository). C'est le mot de GitHub pour un endroit qui garde un seul jeu. Donne-lui le nom de ton jeu.",
    "Envoie les fichiers de ton jeu, tout le contenu du dossier où se trouve index.html. GitHub accepte jusqu'à 100 fichiers à la fois. Si tu en as plus, envoie-les en plusieurs fois.",
    "Enregistre. GitHub appelle ça « Commit changes ».",
    "Reviens sur Ruken et choisis « Connecter GitHub ».",
  ],
  folder: "Prépare le dossier de ton jeu",
  setup: [
    "Ruken démarre ton jeu à partir d'un fichier appelé index.html.",
    "Ouvre d'abord index.html sur ton propre ordinateur. Si ton jeu tourne dans ton navigateur, il est prêt.",
    "Si ton jeu a été fait avec un outil de création de jeux, exporte-le d'abord pour le web. L'outil appelle peut-être ça « Web » ou « HTML5 ».",
    "Si index.html est dans un autre dossier, dis à Ruken lequel. Sous « Quel dossier ? », écris le nom du dossier, comme web/build.",
  ],
  recording: [
    {
      title: "Sur téléphone ou tablette",
      devices: [
        {
          title: "iPhone ou iPad",
          lines: [
            "Ouvre Réglages, puis Centre de contrôle. Ajoute Enregistrement de l'écran.",
            "Balaie vers le bas depuis le coin en haut à droite de l'écran. Sur un téléphone avec un bouton principal, balaie plutôt vers le haut depuis le bas.",
            "Appuie sur le bouton d'enregistrement rond. Attends la fin du compte à rebours de trois secondes.",
            "Ouvre ton jeu et joue.",
            "Balaie à nouveau vers le bas et appuie sur le bouton d'enregistrement pour arrêter. Ta vidéo est dans Photos.",
          ],
        },
        {
          title: "Téléphone Android",
          lines: [
            "Balaie vers le bas depuis le haut de l'écran. Recommence si besoin.",
            "Choisis Enregistrer l'écran. Sur certains téléphones, ça s'appelle Enregistreur d'écran.",
            "Appuie sur Démarrer.",
            "Ouvre ton jeu et joue.",
            "Balaie vers le bas et appuie sur Arrêter. Ta vidéo est dans Photos ou Galerie.",
          ],
        },
      ],
    },
    {
      title: "Sur ordinateur",
      devices: [
        {
          title: "Ordinateur Windows",
          lines: [
            "Ouvre ton jeu dans ton navigateur.",
            "Appuie en même temps sur la touche Windows et la lettre G. La Game Bar s'ouvre.",
            "Pour la vidéo verticale, rends d'abord la fenêtre de ton navigateur plus haute que large, comme un écran de téléphone. Pour la vidéo large, rends-la plus large que haute.",
            "Choisis Capturer, puis le bouton d'enregistrement rond.",
            "Joue à ton jeu, puis choisis le bouton d'arrêt. Ta vidéo est dans ton dossier Vidéos, dans Captures.",
          ],
        },
        {
          title: "Mac",
          lines: [
            "Ouvre ton jeu dans ton navigateur.",
            "Appuie en même temps sur Majuscule, Commande et 5.",
            "Pour la vidéo large, choisis Enregistrer l'écran complet, puis Enregistrer.",
            "Pour la vidéo verticale, choisis plutôt Enregistrer la partie sélectionnée. Fais glisser le cadre jusqu'à ce qu'il soit plus haut que large, comme un écran de téléphone, puis choisis Enregistrer.",
            "Joue à ton jeu, puis appuie sur le bouton d'arrêt en haut de l'écran.",
            "Ta vidéo est sur ton Bureau. Ruken accepte ce type de fichier.",
          ],
        },
      ],
    },
    {
      title: "Trop lourde ?",
      devices: [
        {
          title: "Sur téléphone ou tablette",
          lines: [
            "Ouvre ta vidéo dans Photos.",
            "Choisis Modifier.",
            "Fais glisser vers l'intérieur les deux bouts de la bande en bas, pour ne garder que la partie que tu veux.",
            "Choisis OK. C'est enregistré.",
          ],
        },
        {
          title: "QuickTime Player",
          lines: [
            "Ouvre ta vidéo dans QuickTime Player. Il est sur tous les Mac.",
            "Choisis Édition, puis Élaguer.",
            "Fais glisser les deux bouts jaunes vers l'intérieur, puis choisis Élaguer.",
            "Choisis Fichier, puis Enregistrer.",
          ],
        },
      ],
    },
  ],
} as const satisfies HelpWordsShape;
