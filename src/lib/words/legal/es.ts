import {
  ADULT_AGE,
  CODE_LIFETIME_MS,
  DELETION_WAIT_DAYS,
  KEY_UNUSED_DAYS,
  PENDING_MS,
  SESSION_SECONDS,
  STAFF_SESSION_SECONDS,
  WELCOME_BACK_MAX_AGE_SECONDS,
} from "../../account-rules.ts";
import type { LegalWordsShape } from "./shape.ts";

const sessionDays = SESSION_SECONDS / 86400;
const pendingMinutes = PENDING_MS / 60000;

const openIn = "El registro está abierto en Estados Unidos, Canadá, Australia, Nueva Zelanda y Japón.";

export const words = {
  locale: "es",
  terms: {
    title: "Términos",
    intro: "Estas son las reglas para usar Ruken. Al crear una cuenta, las aceptas.",
    short: [
      "Una cuenta por persona. Inicia sesión con tu email y una contraseña. No le des tu código a nadie: Ruken nunca te lo pide.",
      "Los juegos funcionan en tu navegador. Tus partidas guardadas se quedan en tu cuenta. Un juego puede retirarse; si pasa, tus partidas se conservan.",
      "Gratis hasta el lanzamiento de Ruken.",
      "Las reseñas, las conversaciones, los clips y tu página son tuyos. Permites que Ruken los muestre en Ruken. Retiramos lo que incumple las reglas.",
      "Los autores son dueños de sus juegos y aceptan el acuerdo de autor en el Estudio. Una persona juega cada juego antes de que salga.",
      "Avísanos con Informar de un problema. Podemos poner en pausa una cuenta que incumple las reglas, y te decimos por qué. Si se trata de daño a un menor, puede que solo digamos que era algo que no permitimos.",
    ],
    what: {
      title: "Qué es Ruken",
      bullets: [
        "Ruken es un lugar para encontrar juegos y jugarlos en tu navegador.",
        "Mirar es gratis. Cualquiera puede ver el feed sin una cuenta.",
        "Para jugar necesitas una cuenta. Es gratis hasta el lanzamiento de Ruken.",
        "Los autores ponen sus juegos en Ruken. Cada autor tiene una página con sus juegos y enlaces.",
      ],
      after:
        "Estas reglas cubren ruken.io y la herramienta de línea de comandos. El código que otras personas escribieron para ellos tiene sus propias licencias, en la página Licencias.",
    },
    who: {
      title: "Quién puede unirse",
      bullets: [
        `Debes tener ${ADULT_AGE} años o más para crear una cuenta, vivas donde vivas.`,
        openIn,
        "Una persona, una cuenta. Usa un email que sea tuyo.",
        `Si tienes menos de ${ADULT_AGE} años y ya tienes una cuenta, queda bloqueada hasta que cumplas ${ADULT_AGE}. Aun así, puedes iniciar sesión para descargar tus datos o eliminar tu cuenta.`,
      ],
    },
    account: {
      title: "Tu cuenta",
      bullets: [
        "No le des tu contraseña a nadie. Lo que pasa en tu cuenta depende de ti.",
        "Puedes cambiar tu contraseña o eliminar tu cuenta cuando quieras en Ajustes.",
      ],
    },
    membership: {
      title: "Cuánto cuesta",
      bullets: ["Ruken es gratis hasta su lanzamiento. No das una tarjeta ni una forma de pago para unirte."],
    },
    games: {
      title: "Los juegos en Ruken",
      bullets: [
        "Los juegos los hacen los autores, no Ruken. Una persona de Ruken revisa cada juego antes de que llegue a Ruken.",
        `Por ahora, en Ruken no hay juegos para adultos (${ADULT_AGE}+).`,
        "Un juego funciona separado de Ruken. Nunca recibe tu inicio de sesión ni tu cuenta.",
        "Un autor puede quitar su juego de Ruken en cualquier momento, así que un juego que te gusta puede desaparecer.",
      ],
    },
    rules: {
      title: "Lo que ningún juego puede tener",
      after:
        "Una persona de Ruken comprueba esto antes de que un juego llegue a Ruken. Un juego que lo incumple se retira.",
      bullets: [
        "Nada de pornografía.",
        "Nada de apuestas.",
        "Nada de anuncios. Un juego no puede mostrar anuncios de ningún tipo.",
      ],
    },
    fair: {
      title: "Juega limpio",
      bullets: [
        "No intentes entrar por la fuerza en Ruken ni en la cuenta de nadie.",
        "No uses Ruken para incumplir la ley ni para hacer daño a nadie.",
        "No pongas en Ruken nada que no tengas derecho a compartir.",
        "No uses Ruken si las leyes de sanciones de EE. UU. dicen que no podemos darte servicio.",
      ],
    },
    post: {
      title: "Lo que publicas",
      text: "Lo que publicas en Ruken es tuyo. Nos permites guardarlo, copiarlo y mostrarlo para que Ruken funcione, gratis, hasta que se elimine. Publica solo lo que hiciste tú o puedes compartir. Podemos retirar cualquier cosa que incumpla estos términos.",
    },
    copied: {
      title: "Obras copiadas",
      text: "Si algo de aquí copia tu obra, envíanos un aviso desde la página Obras copiadas. Lo retiramos rápido. Cerramos las cuentas de quienes siguen subiendo lo que no es suyo.",
    },
    pause: {
      title: "Si ponemos en pausa o cerramos tu cuenta",
      text: "Podemos poner en pausa o cerrar una cuenta que incumple estas reglas. Te decimos por qué, salvo que la ley o la seguridad de alguien nos lo impida. Puedes pedirnos que lo miremos otra vez. Puedes eliminar tu cuenta cuando quieras.",
    },
    makers: {
      title: "Si haces juegos",
      text: "Antes de enviar tu primer juego, aceptas el acuerdo de autor. Dice lo que permites que Ruken haga con tu juego y cómo cobran los autores. Si esta página y el acuerdo dicen cosas distintas, vale el acuerdo.",
    },
    wrong: {
      title: "Si algo sale mal",
      bullets: [
        "Nos esforzamos para que Ruken siga funcionando, pero lo ofrecemos “tal como está”. No podemos prometer que siempre funcionará ni que todos los juegos funcionarán en tu dispositivo.",
        "Si te debemos dinero por un problema, lo máximo que debemos es lo que nos pagaste en los 12 meses anteriores, o $100 (dólares de EE. UU.) si es más. No respondemos por cosas que nadie podía prever.",
        "Nada de esto limita lo que debemos por el daño que causamos a propósito o por un descuido muy grave, ni ningún derecho que tu ley diga que no se te puede quitar. En Australia y Nueva Zelanda, conservas tus garantías de consumidor.",
      ],
    },
    disagree: {
      title: "Si no estamos de acuerdo",
      bullets: [
        "Escríbenos primero. Ambas partes damos 30 días para arreglarlo antes de ir a un tribunal.",
        "Se aplica la ley de Illinois, en EE. UU., y deciden sus tribunales. Puedes acudir a un tribunal de reclamos menores donde vives. Si eres una persona consumidora fuera de EE. UU., conservas los derechos que te da tu propia ley y puedes ir a un tribunal allí.",
      ],
    },
    changes: {
      title: "Cambios",
      text: "Cuando un cambio es importante para ti, te enviamos un email al menos 30 días antes de que empiece, y te pedimos que lo aceptes la próxima vez que abras Ruken. Si no lo aceptas, puedes eliminar tu cuenta. Con cada cambio, cambiamos la fecha de arriba.",
    },
    feedLink: "Cómo funciona el feed",
    makerLink: "Leer el acuerdo de autor",
    licensesLink: "Licencias",
    copiedLink: "Obras copiadas",
    contactLink: "Contacto",
    privacyLink: "Leer qué guardamos de ti",
  },
  privacy: {
    title: "Privacidad",
    short: [
      "Puedes ver el feed sin una cuenta.",
      "Para crear una cuenta, necesitamos tu email, una contraseña y tu fecha de nacimiento.",
      `No guardamos tu cumpleaños. Solo guardamos el día en que cumples ${ADULT_AGE}.`,
      "La membresía es gratis hasta el lanzamiento de Ruken. No pedimos tarjeta ni forma de pago.",
      "Contamos cuánto tiempo juegan los miembros a cada juego, para poder pagar a quienes lo hicieron.",
      "Ruken no tiene anuncios, y ningún juego en Ruken puede tenerlos. No vendemos lo que sabemos de ti.",
      "Algunas partes de Ruken están desactivadas por ahora, como las reseñas, las conversaciones y las preguntas a los autores. Esta página las sigue cubriendo, porque guardamos lo que dejaste allí.",
      `Puedes eliminar tu cuenta cuando quieras. ${DELETION_WAIT_DAYS} días después, quitamos tus datos, salvo los registros que aparecen en Eliminar tu cuenta.`,
    ],
    keep: {
      title: "Qué guardamos",
      bullets: [
        "El email con el que inicias sesión, y tu número de teléfono si te uniste con uno. Enviamos a tu email los códigos y los avisos sobre tu cuenta.",
        "Tu contraseña. La guardamos codificada, así que nadie en Ruken puede leerla.",
        "Tu nombre. El nombre que das al unirte. Lo ven las personas que te siguen, tus amigos y cualquiera que vea tus juegos.",
        "Tu dirección. Creamos una a partir de tu nombre, para que tus amigos puedan encontrarte y enviarte juegos.",
        "El idioma que elegiste. Lo guardamos con tu cuenta, para que Ruken y nuestros emails lo usen dondequiera que inicies sesión. Lo eliminamos con tu cuenta.",
        `Tu edad. Te pedimos tu fecha de nacimiento para comprobar que tienes edad para unirte. Solo guardamos el día en que cumples ${ADULT_AGE}, para saber si tienes menos de ${ADULT_AGE}. Si no tienes edad para unirte, no guardamos nada de lo que escribiste.`,
        "Guardamos qué Términos aceptaste y cuándo. Eso lo eliminamos con tu cuenta.",
        `Mientras te registras. Hasta que escribes el código que te enviamos por email, guardamos tu email, tu contraseña codificada y el día en que cumples ${ADULT_AGE}, durante un máximo de ${pendingMinutes} minutos.`,
        `Dónde tienes la sesión abierta. De cada teléfono o computadora donde inicias sesión, guardamos su dirección de internet y el nombre de su navegador. Una sesión dura ${sessionDays} días desde la última vez que usaste Ruken, o hasta que la cierres.`,
        `Tus computadoras. Si dejas que una computadora use tu Ruken (npx @ruken/cli sign-in), guardamos su nombre, una copia codificada de su clave, cuándo le diste acceso y cuándo se usó por última vez. Una clave deja de funcionar después de ${KEY_UNUSED_DAYS} días sin uso, o cuando la quitas. Cambiar o restablecer tu contraseña quita todas las computadoras.`,
        `Mientras una computadora pide iniciar sesión. Guardamos la ciudad y el país desde donde lo pidió, para mostrártelos antes de que digas Sí. El código sirve durante ${CODE_LIFETIME_MS / 60000} minutos, y los códigos viejos se borran a medida que llegan otros nuevos.`,
        "La lista de espera. Mientras a Ruken solo se entre con invitación, si te unes sin una, guardamos que estás esperando y desde cuándo. El personal ve tu nombre, tu dirección de Ruken y cuándo te uniste. Eliminamos el registro de que esperaste cuando te dejamos entrar, o con tu cuenta. Guardamos una nota de quién te dejó entrar y cuándo.",
        "Tu página de miembro. Guardamos tu nombre y tu dirección de miembro, una línea sobre ti, la foto, la portada y los enlaces que agregues, y el orden de tus secciones. Si publicas tu página, cualquiera puede ver tu nombre y tu dirección. Los números son simples totales.",
        "Fotos y portadas. Una foto o una portada nueva se ve enseguida. Nadie en Ruken la mira antes. Cualquiera puede denunciar una página, y entonces la mira una persona de Ruken. No enviamos tus fotos a ningún revisor de fuera.",
        "Enlaces. Comprobamos la dirección de un enlace nuevo con nuestras propias reglas antes de que lo vea nadie más. No se la enviamos a nadie. Si no pasa, lo mira una persona de Ruken.",
        "Tu bandeja. La formamos con cosas que ya están en Ruken: respuestas para ti, me gusta, seguimientos y juegos que sigues o tienes en tu lista de deseos. Guardamos cuándo la miraste por última vez y qué tipos de avisos nos pediste destacar.",
        "Preguntas a un autor. Cuando pides ayuda a un autor, su equipo puede leer tu pregunta y lo que escribas después. El personal de Ruken solo la lee si tú o el autor denuncian un mensaje. En ese caso ve ese mensaje y los anteriores. La eliminamos cuando eliminas tu cuenta. Las personas en Japón no pueden enviarlas ni recibirlas.",
        "Puedes denunciar la página de cualquiera. Guardamos qué página, tu motivo, lo que hayas escrito y cuándo. Solo el personal lee la denuncia. Puedes elegir silenciar a la persona cuando la denuncia se haya enviado.",
        "Denuncias. Cuando denuncias algo, guardamos una nota de lo que decidimos durante 90 días para poder decírtelo. Nunca le decimos a nadie quién hizo una denuncia.",
        "Mensajes a Ruken. Si nos escribes desde la página Contacto, guardamos lo que escribiste, tu email, tu idioma, cuándo llegó, qué hicimos y nuestra respuesta. Algunos formularios también piden tu nombre, tu dirección o tu número de teléfono, y eso también lo guardamos. Lo lee el personal. Un aviso sobre obras copiadas se le puede mostrar a la persona que subió la obra, y la respuesta a un aviso va a la persona que lo envió. Lo eliminamos un año después de responder. Si trata de una imagen íntima, de obras copiadas, o de la policía y los tribunales, lo eliminamos 3 años después.",
        "Cuando Ruken actúa. Si devolvemos un juego, retiramos algo, damos una advertencia o ponemos en pausa una cuenta, guardamos qué hicimos, cuándo y por qué. El personal también puede escribir notas sobre una cuenta. Las guardamos después de que se elimina la cuenta. Nombran la cuenta con un código, y ocultamos los números de teléfono, los emails y las fechas de nacimiento que el personal escribe en las notas sobre una cuenta.",
        "Si te avisamos de algo que decidimos, el mensaje se queda en tu bandeja durante 90 días. Si nos pides que lo miremos otra vez, eliminamos lo que escribiste con tu cuenta. Si lo pediste en nombre de un estudio, se borra cuando se elimina el estudio.",
        "Si cerramos una cuenta para siempre, guardamos una copia codificada de su número de teléfono y su email, para que no puedan usarse para volver a unirse. La guardamos después de que se elimina la cuenta.",
        `Daño a un menor. Si una foto o una portada pudiera dañar a un menor, la guardamos bajo llave y podemos informar de ello a la CyberTipline, como pide la ley. Guardamos la foto y quién la subió, con su nombre, su dirección en Ruken, su número de teléfono, el email con el que inicia sesión, el email con el que paga si lo hay, el día en que cumple ${ADULT_AGE}, su país y región, cuándo se unió, y hasta 50 inicios de sesión con la dirección de internet, el tipo de dispositivo y el lugar aproximado. Lo guardamos después de que se elimina la cuenta. Si nos equivocamos y no informamos, eliminamos lo que copiamos sobre esa persona después de 7 días, salvo que haya otro caso sobre ella abierto o ya informado.`,
      ],
    },
    shares:
      "Quién comparte el dinero de tu estudio. Guardamos quién lo comparte, el porcentaje de cada persona y quién dijo que sí. Cualquiera puede ver tu parte en la página de dinero del estudio. La guardamos después de que eliminas tu cuenta, sin tu nombre.",
    fans: "Quién te trajo. Si te unes desde el enlace de un autor, guardamos qué autor fue, para poder pagarle. El autor ve cuántas personas se unieron, nunca quiénes.",
    deeper: {
      play: [
        "De dónde vienes. Cuando tocas Jugar con la sesión iniciada, guardamos qué te llevó al juego (el feed, la página de un autor, la Búsqueda o un amigo) y si usas un teléfono, una tableta o una computadora. Lo eliminamos cuando eliminas tu cuenta.",
        "Lo que ven los autores. El autor de un juego ve totales: cuántas personas jugaron, si volvieron, qué las trajo, en qué jugaron y el país que eligieron al unirse. Nunca quiénes, y nunca un grupo de menos de 10 personas.",
      ],
      clip: "Los clips que ves. Contamos cuántas veces se muestra cada clip, se mira durante 3 segundos y se juega desde él. Guardamos los números, no quién.",
    },
    team: "Si te unes al equipo de un estudio, guardamos que estás en él, qué puedes hacer allí y cuándo te uniste. El equipo puede ver tu nombre, tu foto y lo que puedes hacer, y también quienes visitan la página del estudio, salvo que te ocultes allí. Una invitación se guarda hasta que la respondes o la retiran. Cuando te vas, eliminamos tu lugar en el equipo.",
    moved: "Si pasas un juego a un estudio, guardamos que antes lo tenías tú y cuándo lo pasaste.",
    editors:
      "Si cambias un juego de un estudio, guardamos qué cambiaste y cuándo, y el equipo puede ver que fuiste tú. Si un Titular devuelve un cambio, guardamos lo que escribió hasta que lo envíes de nuevo. Cuando dejas el equipo, tu nombre se quita de lo que cambiaste.",
    history: [
      "Cuando tú o tu equipo cambian un juego, guardamos qué cambió, cuándo y quién lo hizo. Si se hizo con una clave creada para un asistente o un script, también guardamos el nombre de la clave. Si enviamos archivos nuevos desde GitHub por ellos, guardamos eso. De los textos, las respuestas, los precios, los colores y el origen de los archivos, también guardamos lo que había antes. Guardamos quién lo envió a revisión, cuándo lo recibieron los jugadores, si lo revisamos y, si se deshizo, cuándo y quién. Cada cambio se queda hasta un año. En un estudio, sus Titulares y las personas que pueden editar ven los cambios y quién los hizo. Cuando dejas un equipo, tu nombre y los de tus claves se quitan de los cambios de allí.",
      "Si creas una clave para un asistente de IA o un script, guardamos su nombre, una copia codificada de la clave, para qué juegos es, qué puede hacer, y cuándo se creó y se usó por última vez. Lo eliminamos cuando quitas la clave, cambias tu contraseña, dejas ese equipo o eliminas tu cuenta. El nombre de la clave se queda en los cambios que hizo hasta un año, o hasta que dejes ese equipo. Si nos pides enviar versiones nuevas desde GitHub, guardamos quién lo activó y cuándo, la versión más nueva que vimos y cuándo miramos. Lo eliminamos cuando se desactiva.",
    ],
    using: [
      "Si usas Ruken como un estudio, guardamos lo que sigues, marcas con me gusta o guardas, lo que deshaces y cuándo, hasta un año. Sus Titulares y las personas que pueden editar pueden ver que fuiste tú. Cuando dejas el equipo, tu nombre se quita de ello.",
      "Guardamos qué estudio usas en cada teléfono o computadora, hasta que vuelvas a tu cuenta o cierres sesión.",
    ],
    notices: {
      keep: "Si haces juegos, te enviamos un email cuando pasa algo con ellos o con tu estudio, como una pregunta, una reseña, una venta, alguien que se une a tu equipo o noticias de Ruken. Tú eliges qué te enviamos en tu Estudio. Guardamos qué elegiste y cuándo, y cuándo te enviamos noticias por última vez. Eliminamos todo eso con tu cuenta.",
      resend:
        "Resend envía nuestros emails: códigos, avisos sobre tu cuenta, respuestas cuando nos escribes y noticias sobre los juegos que haces o tu estudio.",
    },
    translations:
      "Cuando alguien lee Ruken en otro idioma, enviamos las palabras públicas de esa página, como la página de un juego, una reseña o una conversación, a Anthropic, cuya IA las traduce. No enviamos quién las escribió. Guardamos la traducción hasta que las palabras se cambien o se eliminen. Anthropic no entrena su IA con ellas. Las elimina en un plazo de 30 días, salvo que tenga que conservarlas más tiempo por ley o porque incumplen sus reglas.",
    playerEmails: {
      keep: "Si tienes 18 años o más y hay un email en tu cuenta, te enviamos un email cuando entras en la prueba de un juego, sale un juego de tu lista de deseos o un autor que sigues publica un juego nuevo. Puedes desactivar cada uno en Ajustes. Guardamos qué elegiste y cuándo, y cuándo te enviamos estas noticias por última vez. Eliminamos todo eso con tu cuenta.",
      resend:
        "Resend envía nuestros emails: códigos, avisos sobre tu cuenta, respuestas cuando nos escribes, noticias sobre tus pruebas, tu lista de deseos y los autores que sigues, y noticias sobre los juegos que haces o tu estudio.",
    },
    paid: [
      "Cómo cobras. Coinflow guarda los datos de tu banco y comprueba quién eres. Guardamos los últimos 4 números y el país de tu banco, o la dirección de tu billetera, hasta que eliminas tu cuenta.",
      "Si puedes cobrar. Guardamos si pasaste la comprobación de identidad, si pagas impuestos en EE. UU. o en otro lugar, y si tu formulario de impuestos está listo. Nunca vemos tu documento ni tu número fiscal. Lo eliminamos cuando eliminas tu cuenta.",
    ],
    safe: {
      title: "Cómo protegemos tu cuenta",
      bullets: [
        "Contamos los intentos desde cada dirección de internet durante un tiempo corto, para frenar a quienes adivinan contraseñas.",
        "Si alguien escribe mal la contraseña de un email o un número demasiadas veces, pausamos durante una hora el inicio de sesión con ese email o número. Para esto lo guardamos codificado.",
      ],
    },
    age: {
      title: "Comprobaciones de edad",
      text: `Por ahora, en Ruken no hay juegos para adultos (${ADULT_AGE}+), así que no se comprueba la edad de nadie con su cara. Si Didit comprobó la tuya antes, guardamos la respuesta y el día en que cumples ${ADULT_AGE}, nunca la foto ni el documento.`,
    },
    texts: {
      title: "Mensajes de texto",
      bullets: [
        "Ruken no envía mensajes de texto ahora. Twilio envió los que mandamos antes.",
        "Guardamos una nota de que salió un mensaje de texto y cuándo. Esa nota no contiene tu número.",
        openIn,
      ],
    },
    membership: {
      title: "Tu membresía",
      bullets: [
        "Unirse es gratis hasta el lanzamiento de Ruken. No pedimos tarjeta ni forma de pago, y no se envía nada a una empresa de pagos.",
        "Guardamos tu plan, si tu membresía está activa y cuándo te uniste. Antes de que empiecen los planes de pago, actualizaremos esta página y te pediremos que agregues una forma de pago antes de cobrarte nada.",
      ],
    },
    play: {
      title: "A qué juegas",
      beat: (seconds: number) =>
        `Mientras juegas, tu navegador nos dice cada ${seconds} segundos si sigues jugando: la pestaña está a la vista, el juego está en pantalla y el juego recibe tus teclas y toques.`,
      bullets: [
        "Cada vez que tocas Jugar, guardamos qué juego, cuándo, y tu cuenta si tienes la sesión iniciada.",
        "Así medimos el tiempo de juego. El tiempo de juego de los miembros decide cómo se reparte su dinero entre los autores y qué juegos salen primero en el feed.",
        "Los juegos funcionan en su propia dirección, separados de Ruken, y nunca ven tu inicio de sesión. Un juego puede hablar con otros sitios web que su autor indicó, y esos sitios ven tu dirección de internet, como cualquier sitio web.",
      ],
    },
    feed: {
      title: "Tu feed",
      bullets: [
        'Si tienes la sesión iniciada, puedes decirle a tu feed de qué quieres más y de qué menos: desde un juego en el feed, desde Tu feed en tu cuenta, o respondiendo a la pregunta "¿Acertamos?". Guardamos qué elegiste y cuándo.',
        "Lo ves todo en Tu feed, y puedes quitar lo que quieras. Empezar de nuevo lo olvida todo. Si desactivas Aprender de lo que veo, no se guarda nada nuevo, y si lo vuelves a activar, empieza de cero.",
        "Desaparece cuando eliminas tu cuenta.",
      ],
    },
    clip: {
      title: "Lo que haces en un clip",
      bullets: [
        "Juegos que te gustan, guardas o reposteas. Cuando tocas Me gusta, Guardar o Repostear en un juego, guardamos qué juego, cuál tocaste y cuándo. Todos ven a cuántas personas les gusta un juego. Tus amigos (personas que sigues y que también te siguen) también ven tu nombre en los juegos que te gustan, y tu foto si eres mayor de edad; nadie más ve quién. Desaparece cuando lo tocas otra vez, o cuando eliminas tu cuenta.",
        "Más así o menos así. Guardamos qué juego, qué elegiste y cuándo, para cambiar tu feed.",
        "Juegos que denuncias. Si denuncias un juego, guardamos qué juego, qué dijiste que estaba mal, lo que hayas escrito y cuándo. Solo lo lee el personal de Ruken. El autor del juego nunca ve quién lo denunció. Desaparece cuando lo retiras, o cuando eliminas tu cuenta.",
        "Cuando tocas, tu dispositivo envía un código corto para que un toque enviado dos veces cuente una sola vez. Guardamos el código un día.",
      ],
    },
    friends: {
      title: "Seguir, amigos y envíos",
      bullets: [
        `Autores y juegos que sigues. Guardamos a quién y qué sigues, y cuándo. En una página pública de un adulto, cualquiera puede abrir las listas de seguidores y seguidos. Si tienes menos de ${ADULT_AGE} años, solo tus amigos pueden abrir las tuyas. Solo tú puedes ver qué juegos sigues. Quitamos el seguimiento cuando dejas de seguir, o cuando tú o el autor eliminan su cuenta.`,
        "Los amigos son personas que sigues y que también te siguen.",
        "Lo que ven tus amigos. Solo tus amigos pueden ver a qué juegas ahora, a qué jugaste esta semana y qué acabas de conseguir. Los tres interruptores empiezan activados. Puedes desactivar cada uno en Ajustes.",
        "Personas que bloqueas, silencias o restringes. Guardamos lo que elegiste en la lista Personas de Ajustes. Nunca se lo decimos a la otra persona. Silenciar te oculta lo que publica. Restringir le oculta tu actividad. Solo esa persona puede ver sus respuestas a tus reseñas y conversaciones, además del personal y del autor del juego en el Estudio.",
        "Bloquear oculta tu página a su cuenta, hace que dejen de seguirse y borra los juegos y las conversaciones que compartieron. Desbloquear no recupera nada de eso. Un bloqueo solo se aplica a una cuenta con la sesión iniciada. Los visitantes sin sesión pueden seguir viendo las páginas públicas de adultos.",
        "Juegos que te envían tus amigos. Cuando un amigo te envía un juego, guardamos quién envió qué juego a quién, cuándo, y cuándo lo viste por primera vez. Cuando quitas un juego de Te toca, nunca se lo decimos a quien lo envió. Todo desaparece cuando cualquiera de los dos elimina su cuenta.",
      ],
    },
    wish: {
      title: "Juegos que quieres",
      text: "En un juego que aún no ha salido, puedes tocar Lista de deseos. Guardamos qué juegos elegiste y cuándo, y te avisamos cuando salen. Nadie más ve tu lista. Los autores ven cuántas personas agregaron su juego, nunca quiénes. Un juego se borra cuando lo quitas de tu lista, y toda la lista se borra cuando eliminas tu cuenta.",
    },
    reviews: {
      title: "Reseñas y conversaciones",
      bullets: [
        "Mostramos tus estrellas y tus palabras, tus respuestas, tus conversaciones y tus comentarios con tu nombre.",
        "Guardamos las denuncias que haces sobre una reseña, una respuesta, una conversación o un comentario, y las que se hacen sobre los tuyos. El personal ve qué se denunció, por qué y cuándo.",
      ],
    },
    testing: {
      title: "Pruebas de juegos",
      text: "Cuando un juego aún no ha salido, puedes pedir ser tester, y su autor puede invitarte o enviarte un enlace. Guardamos que lo pediste o que entraste, cómo, qué respondió el autor y cuándo. El autor ve tu nombre, la dirección de tu página, tu foto y cuándo lo pediste o entraste. Si retiras tu solicitud o sales de la prueba, lo borramos. Si el autor dijo que no o terminó tu prueba, lo guardamos hasta que elimines tu cuenta. También guardamos los enlaces de invitación de los autores, incluso los viejos, para que un enlace viejo siga abriendo la página del juego.",
    },
    makers: {
      title: "Si haces juegos",
      bullets: [
        "Tu página: su dirección, tu nombre, una línea sobre ti, tu foto, tus enlaces y tus colores. Se aplican los mismos límites de edad que en una página de miembro.",
        "Contamos las visitas a tu página y los toques en tus enlaces. Guardamos los números, no quién.",
        "Tus juegos: los archivos que copiamos de tu GitHub, tus clips y tus respuestas sobre cada juego. También se guardan las notas del personal sobre cada juego.",
        "Tu GitHub: cuáles de tus cuentas y repositorios de GitHub dejas que Ruken lea. De ellos leemos los archivos de juego que elijas.",
        "El acuerdo de autor: qué versión aceptaste y cuándo. Y de cada juego, cuándo dijiste que es tuyo o que tienes permiso.",
        "Si denuncias la página de un autor, guardamos qué página, tu motivo, lo que hayas escrito y cuándo. Solo el personal lee la denuncia.",
      ],
    },
    cookies: {
      title: "Las cookies y tu navegador",
      text: "Ruken no tiene cookies para anuncios, ni ninguna que te siga a otros sitios web. Puedes cambiar lo que elegiste cuando quieras en la página de cookies.",
    },
    share: {
      title: "Con quién compartimos",
      text: "Estas empresas manejan algunos de tus datos por nosotros. PostHog solo lo hace si tú lo eliges.",
      after:
        "No vendemos lo que sabemos de ti y no lo compartimos para anuncios. Así que si tu navegador envía una señal de “no vender”, no hay nada que desactivar.",
      bullets: [
        "Cloudflare hace funcionar el sitio web y guarda los archivos de los juegos, los clips y las fotos. Su red ve tu dirección de internet para llevarte cada página. También cuenta las visitas, solo si tú lo eliges.",
        "Neon guarda nuestra base de datos.",
        `Didit comprobaba las edades cuando Ruken tenía juegos ${ADULT_AGE}+.`,
        "Twilio enviaba nuestros mensajes de texto y comprobaba los números de teléfono, cuando Ruken enviaba mensajes de texto.",
        "Resend envía nuestros emails: códigos, avisos sobre tu cuenta y respuestas cuando nos escribes.",
        "GitHub permite que Ruken lea los repositorios que eligen los autores. Sus computadoras también hacen la copia nocturna de nuestra base de datos.",
        "Sentry nos ayuda a encontrar errores.",
        "PostHog cuenta lo que la gente mira y toca, y lo guarda en la UE.",
        "Zoho aloja nuestro buzón: lo que nos envías por email y nuestras respuestas, hasta que lo eliminamos.",
      ],
    },
    where: {
      title: "Dónde están tus datos",
      text: "Guardamos tus datos en Estados Unidos. Algunas de las empresas que nos ayudan también trabajan en otros países. Allí las leyes pueden ser distintas de las tuyas.",
    },
    police: {
      title: "Policía y tribunales",
      text: "Damos los datos de alguien a la policía o a un tribunal solo cuando la ley nos obliga, o cuando alguien podría sufrir un daño grave. Se lo decimos antes a esa persona, salvo que la ley o la seguridad de alguien nos lo impida.",
    },
    errors: {
      title: "Errores y conteo",
      text: "Cloudflare y PostHog solo cuentan con Muestra qué le gusta a la gente activado. Cloudflare cuenta las visitas. Tu navegador le dice qué página abriste, de qué página venías, qué tipo de navegador y dispositivo usas, y lo rápido que cargó la página. Averigua tu país a partir de tu dirección de internet, y no guarda la dirección. No usa cookies, y no podemos saber quién eres por ello. PostHog cuenta lo que la gente mira y toca, y lo guarda en la UE. Cuando algo falla en nuestras propias computadoras, Sentry siempre recibe un informe, sin quién eres. Tu navegador informa de lo que falla solo con Detecta lo que falla activado. Puedes usar todo Ruken con los dos desactivados.",
    },
    logs: {
      title: "Registros",
      text: "La red de Cloudflare ve tu dirección de internet para llevarte la página. Lo que guardamos sobre una cuenta es lo que esta página indica más arriba.",
    },
    long: {
      title: "Cuánto tiempo lo guardamos",
      text: "Mientras tienes una cuenta, guardamos lo que indica esta página. Después de que la eliminas, se quedan los registros que aparecen en Eliminar tu cuenta.",
    },
    choices: {
      title: "Lo que puedes elegir",
      bullets: [
        'Eliminar tu cuenta: abre Ajustes y luego "Eliminar mi cuenta".',
        'Cambiar tu contraseña: abre Ajustes y luego "Contraseña".',
        'Quitar una computadora: abre Ajustes, luego "Dónde tienes la sesión abierta" y luego "Quitar" en Tus computadoras.',
      ],
    },
    ask: {
      title: "Lo que puedes pedir",
      text: "Vivas donde vivas, puedes pedir ver lo que guardamos sobre ti, recibir una copia, que lo corrijamos o que lo eliminemos. Pídelo desde la página Contacto. Comprobamos que eres tú y respondemos en un plazo de 4 semanas. Si no te gusta nuestra respuesta, pídenos que lo miremos otra vez, o acude a la oficina de privacidad del lugar donde vives.",
    },
    under: {
      title: `Menos de ${ADULT_AGE} años`,
      bullets: [
        `Ruken es para personas de ${ADULT_AGE} años o más. Si tienes menos, no puedes crear una cuenta.`,
        `Si tienes menos de ${ADULT_AGE} años y ya tienes una cuenta, queda bloqueada hasta que cumplas ${ADULT_AGE}. Guardamos lo que hay en ella. Aun así, puedes iniciar sesión para descargar tus datos o eliminar tu cuenta.`,
        "Si antes le preguntaste a tu madre, tu padre o tu tutor por tu feed, guardamos una copia codificada de su número o email, su respuesta y cuándo la dio, hasta que eliminas tu cuenta.",
        `Si tienes menos de ${ADULT_AGE} años, o no sabemos tu edad, no ves juegos para adultos.`,
        `Si tienes menos de ${ADULT_AGE} años, tu página es solo para amigos. Los demás solo ven tu nombre, tu dirección, los números y Seguir. Nadie más, ni siquiera un amigo, ve tu foto, tu portada ni tus enlaces. Solo los miembros con la sesión iniciada pueden encontrarte en Buscar, y solo con tu dirección completa.`,
      ],
    },
    delete: {
      title: "Eliminar tu cuenta",
      bullets: [
        `Cuando eliminas tu cuenta, tu membresía termina en el acto. Se cierra tu sesión en todas partes, y se quitan todas las computadoras a las que diste acceso. Tienes ${DELETION_WAIT_DAYS} días para cambiar de idea: solo inicia sesión otra vez.`,
        `Después de ${DELETION_WAIT_DAYS} días, quitamos tu número de teléfono, tu email, tu nombre y tu edad, tu página, tu foto y tus enlaces, tu conexión con GitHub y tu lista de juegos. Los juegos que están publicados en Ruken se quedan, con sus archivos, clips e imágenes, y Ruken los cuida. Tus otros juegos se borran, con sus archivos, clips e imágenes. Si cerramos tu cuenta para siempre, se queda una copia codificada de tu número de teléfono y tu email. Si guardamos bajo llave algo tuyo porque podía dañar a un menor, también se queda lo que copiamos para eso, salvo que nos hayamos equivocado.`,
        "Al mismo tiempo, quitamos tu portada, lo que elegiste para tus secciones y los interruptores de Lo que ven tus amigos. Borramos los bloqueos, los silencios y las restricciones en los dos sentidos.",
        "Algunos registros se quedan, sin número de teléfono ni email: los pagos, el tiempo de juego, qué acuerdo aceptó un autor, cuándo dijo que un juego es suyo y que salieron mensajes de texto. Los necesitamos para que nuestras cuentas de dinero estén bien. También se quedan lo que el personal decidió sobre tu cuenta y por qué, y las notas que escribió sobre ella. Nombran la cuenta con un código.",
        "Si hiciste juegos, también se quedan el nombre y la línea de cada juego, el repositorio de GitHub de donde vino y las notas del personal sobre él. El nombre de un repositorio suele contener tu nombre de GitHub.",
        "Twilio guarda sus propios registros según sus propias reglas.",
        "Copias de seguridad. Cada noche hacemos una copia bajo llave de nuestra base de datos y una segunda copia de los archivos de Ruken, para que un fallo no los pierda. Las computadoras de GitHub hacen la primera, y Cloudflare guarda las dos. Algo que eliminas puede quedar en estas copias hasta 14 días más. Solo las usamos para comprobarlas y para recuperar Ruken después de un fallo.",
      ],
    },
    changes: {
      title: "Cambios",
      text: "Cuando Ruken cambia lo que guarda, esta página también cambia, y también la fecha de arriba.",
    },
    termsLink: "Leer los términos",
    cookiesLink: "Cookies",
    contactLink: "Contacto",
    feedLink: "Cómo funciona el feed",
  },
  storage: {
    consent: { purpose: "Recuerda el día y las dos cosas que elegiste.", duration: "Un año." },
    language: { purpose: "Recuerda el idioma que elegiste.", duration: "Un año." },
    video: {
      purpose:
        "Calidad de video. Guardamos lo que elegiste en este dispositivo para que los clips se vean como elegiste.",
      duration: "Hasta que lo borres.",
    },
    motion: {
      purpose:
        "Animaciones. Guardamos lo que elegiste en este dispositivo para que las pantallas se muevan, o se queden quietas, como elegiste.",
      duration: "Hasta que lo borres.",
    },
    session: {
      purpose: "Mantiene tu sesión iniciada.",
      duration: `Hasta ${sessionDays} días desde la última vez que usaste Ruken, o hasta que cierres sesión.`,
    },
    staff: {
      purpose:
        "Inicio de sesión del personal. Si trabajas en Ruken, guardamos un segundo inicio de sesión en este dispositivo mientras usas las páginas del personal.",
      duration: `Hasta ${STAFF_SESSION_SECONDS / 3600} horas, o hasta que cierres sesión.`,
    },
    signup: {
      purpose: "Mantiene tu registro en marcha mientras escribes el código que te enviamos por email.",
      duration: `${pendingMinutes} minutos.`,
    },
    posthog: {
      purpose:
        "Permite que PostHog cuente tu navegador una sola vez. Solo está ahí mientras Muestra qué le gusta a la gente está activado.",
      duration: "Un año, o hasta que lo desactives.",
    },
    welcome: {
      purpose: 'Dice "Qué gusto verte de nuevo" una vez, después de que cancelas la eliminación de tu cuenta.',
      duration: `${WELCOME_BACK_MAX_AGE_SECONDS / 60} minutos.`,
    },
  },
  cookiePage: {
    title: "Cookies",
    short: [
      "Algunas cookies mantienen tu sesión iniciada. Esas siempre están activadas.",
      "Otras nos ayudan a ver qué falla y qué le gusta a la gente. Tú eliges.",
      "Sin anuncios, así que sin cookies de anuncios.",
    ],
    choices: { title: "Lo que puedes elegir" },
    working: {
      title: "Hace que Ruken funcione",
      line: "Iniciar sesión, tu idioma y lo que elegiste sobre las cookies.",
      always: "Siempre activado",
    },
    breaks: {
      title: "Detecta lo que falla",
      line: "Nos avisa cuando falla una pantalla, para que podamos arreglarla.",
    },
    likes: {
      title: "Muestra qué le gusta a la gente",
      line: "Cuenta las visitas y lo que la gente mira y toca. Nunca quién eres.",
    },
    use: {
      title: "Las cookies que usamos",
      text: "Ruken usa estas cookies para que todo funcione. Tú eliges si Sentry encuentra lo que falla en tu navegador, y si Cloudflare cuenta las visitas y PostHog cuenta lo que la gente mira y toca.",
    },
    long: {
      title: "Cuánto duran",
      text: "Desactivar un interruptor detiene esa herramienta en el acto y quita lo que guardó en tu navegador.",
    },
    saved: "Guardado",
  },
} satisfies LegalWordsShape;
