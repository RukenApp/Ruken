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

const openIn = "O cadastro está aberto nos Estados Unidos, Canadá, Austrália, Nova Zelândia e Japão.";

export const words = {
  locale: "pt-BR",
  terms: {
    title: "Termos",
    intro: "Estas são as regras para usar o Ruken. Ao criar uma conta, você concorda com elas.",
    short: [
      "Uma conta por pessoa. Entre com seu e-mail e uma senha. Não passe seu código para ninguém: o Ruken nunca pede.",
      "Os jogos rodam no seu navegador. Seus jogos salvos ficam na sua conta. Um jogo pode ser retirado; se isso acontecer, o que você salvou é mantido.",
      "Grátis até o lançamento do Ruken.",
      "Avaliações, conversas, clipes e sua página são seus. Você deixa o Ruken mostrar tudo isso no Ruken. Retiramos o que quebra as regras.",
      "Os autores são donos dos seus jogos e concordam com o acordo do autor no Estúdio. Uma pessoa joga cada jogo antes de ele sair.",
      "Avise a gente em Relatar um problema. Podemos pausar uma conta que quebra as regras, e dizemos o motivo. Se for sobre dano a uma criança, talvez a gente só diga que era algo que não permitimos.",
    ],
    what: {
      title: "O que é o Ruken",
      bullets: [
        "O Ruken é um lugar para encontrar jogos e jogar no seu navegador.",
        "Assistir é grátis. Qualquer pessoa pode ver o feed sem uma conta.",
        "Você precisa de uma conta para jogar. É grátis até o lançamento do Ruken.",
        "Os autores colocam seus jogos no Ruken. Cada autor tem uma página com seus jogos e links.",
      ],
      after:
        "Estas regras valem para ruken.io e para a ferramenta de linha de comando. O código que outras pessoas escreveram para eles tem suas próprias licenças, na página Licenças.",
    },
    who: {
      title: "Quem pode participar",
      bullets: [
        `Você precisa ter ${ADULT_AGE} anos ou mais para criar uma conta, onde quer que more.`,
        openIn,
        "Uma pessoa, uma conta. Use um e-mail que seja seu.",
        `Se você tem menos de ${ADULT_AGE} anos e já tem uma conta, ela fica bloqueada até você fazer ${ADULT_AGE}. Você ainda pode entrar para baixar seus dados ou excluir sua conta.`,
      ],
    },
    account: {
      title: "Sua conta",
      bullets: [
        "Não passe sua senha para ninguém. O que acontece na sua conta é responsabilidade sua.",
        "Você pode mudar sua senha ou excluir sua conta quando quiser em Ajustes.",
      ],
    },
    membership: {
      title: "Quanto custa",
      bullets: ["O Ruken é grátis até o lançamento. Você não informa cartão nem forma de pagamento para participar."],
    },
    games: {
      title: "Os jogos no Ruken",
      bullets: [
        "Quem faz os jogos são os autores, não o Ruken. Uma pessoa do Ruken confere cada jogo antes de ele entrar no Ruken.",
        `Por enquanto, não há jogos para adultos (${ADULT_AGE}+) no Ruken.`,
        "Um jogo roda separado do Ruken. Ele nunca recebe seu login nem sua conta.",
        "Um autor pode tirar seu jogo do Ruken a qualquer momento, então um jogo de que você gosta pode sumir.",
      ],
    },
    rules: {
      title: "O que nenhum jogo pode ter",
      after:
        "Uma pessoa do Ruken confere isso antes de um jogo entrar no Ruken. Um jogo que quebra essas regras é retirado.",
      bullets: [
        "Nada de pornografia.",
        "Nada de apostas.",
        "Nada de anúncios. Um jogo não pode mostrar nenhum tipo de anúncio.",
      ],
    },
    fair: {
      title: "Jogue limpo",
      bullets: [
        "Não tente invadir o Ruken nem a conta de ninguém.",
        "Não use o Ruken para quebrar a lei nem para machucar alguém.",
        "Não coloque no Ruken nada que você não tenha o direito de compartilhar.",
        "Não use o Ruken se as leis de sanções dos EUA disserem que não podemos atender você.",
      ],
    },
    post: {
      title: "O que você publica",
      text: "O que você publica no Ruken é seu. Você deixa a gente guardar, copiar e mostrar isso para o Ruken funcionar, de graça, até ser excluído. Publique só o que você fez ou pode compartilhar. Podemos retirar qualquer coisa que quebre estes termos.",
    },
    copied: {
      title: "Obras copiadas",
      text: "Se algo aqui copia uma obra sua, mande um aviso pela página Obras copiadas. Retiramos rápido. Fechamos as contas de quem continua colocando o que não é seu.",
    },
    pause: {
      title: "Se pausarmos ou encerrarmos sua conta",
      text: "Podemos pausar ou encerrar uma conta que quebra estas regras. Dizemos o motivo, a menos que a lei ou a segurança de alguém nos impeça. Você pode pedir para olharmos de novo. Você pode excluir sua conta quando quiser.",
    },
    makers: {
      title: "Se você faz jogos",
      text: "Antes de enviar seu primeiro jogo, você concorda com o acordo do autor. Ele diz o que você deixa o Ruken fazer com seu jogo e como os autores são pagos. Onde esta página e o acordo forem diferentes, vale o acordo.",
    },
    wrong: {
      title: "Se algo der errado",
      bullets: [
        "A gente se esforça para manter o Ruken funcionando, mas ele é oferecido “no estado em que está”. Não podemos prometer que ele sempre vai funcionar, nem que todo jogo vai funcionar no seu aparelho.",
        "Se devermos dinheiro a você por um problema, o máximo que devemos é o que você nos pagou nos 12 meses antes dele, ou $100 (dólares dos EUA) se isso for mais. Não respondemos por coisas que ninguém poderia prever.",
        "Nada disso limita o que devemos por danos que causamos de propósito ou por um descuido muito grave, nem qualquer direito que a sua lei diz que não pode ser tirado. Na Austrália e na Nova Zelândia, você mantém suas garantias de consumidor.",
      ],
    },
    disagree: {
      title: "Se não concordarmos",
      bullets: [
        "Escreva para a gente primeiro. Os dois lados dão 30 dias para resolver antes de ir à Justiça.",
        "Vale a lei de Illinois, nos EUA, e quem decide são os tribunais de lá. Você pode usar um juizado de pequenas causas onde mora. Se você é consumidor ou consumidora fora dos EUA, mantém os direitos que a sua própria lei dá e pode ir à Justiça aí.",
      ],
    },
    changes: {
      title: "Alterações",
      text: "Quando uma alteração é importante para você, mandamos um e-mail pelo menos 30 dias antes de ela começar, e pedimos que você concorde na próxima vez que abrir o Ruken. Se não concordar, você pode excluir sua conta. A cada alteração, mudamos a data lá em cima.",
    },
    feedLink: "Como o feed funciona",
    makerLink: "Ler o acordo do autor",
    licensesLink: "Licenças",
    copiedLink: "Obras copiadas",
    contactLink: "Contato",
    privacyLink: "Ler o que guardamos sobre você",
  },
  privacy: {
    title: "Privacidade",
    short: [
      "Você pode ver o feed sem uma conta.",
      "Para criar uma conta, precisamos do seu e-mail, de uma senha e da sua data de nascimento.",
      `Não guardamos seu aniversário. Guardamos só o dia em que você faz ${ADULT_AGE} anos.`,
      "A assinatura é grátis até o lançamento do Ruken. Não pedimos cartão nem forma de pagamento.",
      "Contamos quanto tempo os membros jogam cada jogo, para podermos pagar quem fez.",
      "O Ruken não tem anúncios, e nenhum jogo no Ruken pode ter anúncios. Não vendemos o que sabemos sobre você.",
      "Algumas partes do Ruken estão desligadas por enquanto, como avaliações, conversas e perguntas aos autores. Esta página ainda vale para elas, porque guardamos o que você deixou lá.",
      `Você pode excluir sua conta quando quiser. ${DELETION_WAIT_DAYS} dias depois, removemos seus dados, menos os registros listados em Excluir sua conta.`,
    ],
    keep: {
      title: "O que guardamos",
      bullets: [
        "O e-mail que você usa para entrar, e seu número de telefone, se você se cadastrou com um. Mandamos para o seu e-mail os códigos e os avisos sobre sua conta.",
        "Sua senha. Guardamos embaralhada, então ninguém no Ruken consegue ler.",
        "Seu nome. O nome que você dá ao se cadastrar. Quem segue você, seus amigos e qualquer pessoa que vê seus jogos veem o nome.",
        "Seu endereço. Criamos um a partir do seu nome, para que amigos possam encontrar você e enviar jogos.",
        "O idioma que você escolheu. Guardamos com sua conta, para que o Ruken e nossos e-mails usem esse idioma onde quer que você entre. Excluímos com sua conta.",
        `Sua idade. Pedimos sua data de nascimento para conferir se você tem idade para participar. Guardamos só o dia em que você faz ${ADULT_AGE} anos, para saber se você tem menos de ${ADULT_AGE}. Se você não tem idade para participar, não guardamos nada do que digitou.`,
        "Guardamos com quais Termos você concordou, e quando. Excluímos isso com sua conta.",
        `Enquanto você se cadastra. Até você digitar o código que mandamos por e-mail, guardamos seu e-mail, sua senha embaralhada e o dia em que você faz ${ADULT_AGE} anos, por até ${pendingMinutes} minutos.`,
        `Onde sua conta está aberta. De cada celular ou computador em que você entra, guardamos o endereço de internet e o nome do navegador. Um login dura ${sessionDays} dias depois da última vez que você usou o Ruken, ou até você sair.`,
        `Seus computadores. Se você deixa um computador usar seu Ruken (npx @ruken/cli sign-in), guardamos o nome dele, uma cópia embaralhada da chave dele, e quando ele foi liberado e usado pela última vez. Uma chave para de funcionar depois de ${KEY_UNUSED_DAYS} dias sem uso, ou quando você a remove. Mudar ou redefinir sua senha remove todos os computadores.`,
        `Enquanto um computador pede para entrar. Guardamos a cidade e o país de onde ele pediu, para mostrar a você antes de dizer Sim. O código vale por ${CODE_LIFETIME_MS / 60000} minutos, e os códigos antigos são apagados conforme chegam novos.`,
        "A lista de espera. Enquanto o Ruken é só para convidados, se você se cadastra sem um convite, guardamos que você está esperando e desde quando. A equipe vê seu nome, seu endereço no Ruken e quando você se cadastrou. Excluímos que você esperou quando liberamos sua entrada, ou com sua conta. Guardamos uma nota de quem liberou você e quando.",
        "Sua página de membro. Guardamos seu nome e endereço de membro, uma linha sobre você, a foto, o banner e os links que você adicionar, e a ordem das suas seções. Se você publica sua página, qualquer pessoa pode ver seu nome e endereço. Os números são simples totais.",
        "Fotos e banners. Uma foto ou um banner novo aparece na hora. Ninguém no Ruken olha antes. Qualquer pessoa pode denunciar uma página, e aí uma pessoa do Ruken olha. Não mandamos suas fotos para nenhum verificador de fora.",
        "Links. Conferimos o endereço de um link novo com nossas próprias regras antes que outra pessoa veja. Não mandamos para ninguém. Se não passar, uma pessoa do Ruken olha.",
        "Sua caixa de entrada. Montamos sua caixa com coisas que já estão no Ruken: respostas para você, curtidas, quem seguiu você e jogos que você segue ou que estão na sua lista de desejos. Guardamos quando você olhou pela última vez e que tipos você pediu para destacar.",
        "Perguntas a um autor. Quando você pede ajuda a um autor, a equipe dele pode ler sua pergunta e o que você escrever depois. A equipe do Ruken só lê se você ou o autor denunciar uma mensagem. Aí ela vê essa mensagem e as anteriores. Excluímos quando você exclui sua conta. Pessoas no Japão não podem enviar nem receber essas perguntas.",
        "Você pode denunciar a página de qualquer pessoa. Guardamos qual página, seu motivo, o que você escreveu e quando. Só a equipe do Ruken lê a denúncia. Você pode escolher silenciar a pessoa depois que a denúncia for enviada.",
        "Denúncias. Quando você denuncia algo, guardamos uma nota do que decidimos por 90 dias para poder contar a você. Nunca contamos a ninguém quem fez uma denúncia.",
        "Mensagens para o Ruken. Se você escreve para a gente pela página Contato, guardamos o que você digitou, seu e-mail, seu idioma, quando chegou, o que fizemos e nossa resposta. Alguns formulários também pedem seu nome, endereço ou número de telefone, e guardamos isso também. A equipe lê. Um aviso sobre obras copiadas pode ser mostrado à pessoa que colocou a obra no ar, e a resposta a um aviso vai para a pessoa que o enviou. Excluímos um ano depois de responder. Se for sobre uma imagem íntima, obras copiadas, ou polícia e tribunais, excluímos 3 anos depois.",
        "Quando o Ruken age. Se devolvemos um jogo, retiramos algo, damos uma advertência ou pausamos uma conta, guardamos o que fizemos, quando e por quê. A equipe também pode escrever notas sobre uma conta. Guardamos isso depois que a conta é excluída. As notas identificam a conta por um código, e escondemos números de telefone, e-mails e datas de nascimento que a equipe digita nas notas sobre uma conta.",
        "Se contamos a você algo que decidimos, a mensagem fica na sua caixa de entrada por 90 dias. Se você pede para olharmos de novo, excluímos suas palavras com sua conta. Se você pediu em nome de um estúdio, elas somem quando o estúdio é excluído.",
        "Se encerramos uma conta para sempre, guardamos uma cópia embaralhada do número de telefone e do e-mail dela, para que não possam ser usados para se cadastrar de novo. Guardamos isso depois que a conta é excluída.",
        `Dano a uma criança. Se uma foto ou um banner puder causar dano a uma criança, guardamos trancado e podemos denunciar à CyberTipline, como a lei pede. Guardamos a foto e quem a colocou no ar, com o nome, endereço no Ruken, número de telefone, o e-mail que a pessoa usa para entrar, o e-mail que usa para pagar, se houver, o dia em que faz ${ADULT_AGE} anos, país e região, quando se cadastrou, e até 50 logins com o endereço de internet, o tipo de aparelho e o lugar aproximado. Guardamos isso depois que a conta é excluída. Se erramos e não denunciamos, excluímos o que copiamos sobre a pessoa depois de 7 dias, a menos que outro caso sobre ela esteja aberto ou tenha sido denunciado.`,
      ],
    },
    shares:
      "Quem divide o dinheiro do seu estúdio. Guardamos quem divide, a porcentagem de cada pessoa e quem disse sim. Qualquer pessoa pode ver sua parte na página de dinheiro do estúdio. Guardamos isso depois que você exclui sua conta, sem seu nome.",
    fans: "Quem trouxe você. Se você se cadastra pelo link de um autor, guardamos qual autor foi, para podermos pagar. O autor vê quantas pessoas se cadastraram, nunca quem.",
    deeper: {
      play: [
        "De onde você veio. Quando você toca em Jogar com a conta aberta, guardamos o que levou você ao jogo (o feed, a página de um autor, a Busca ou um amigo) e se você está no celular, no tablet ou no computador. Excluímos isso quando você exclui sua conta.",
        "O que os autores veem. O autor de um jogo vê totais: quantas pessoas jogaram, se voltaram, o que trouxe essas pessoas, em que aparelho jogaram e o país que escolheram ao se cadastrar. Nunca quem, e nunca um grupo com menos de 10 pessoas.",
      ],
      clip: "Clipes que você vê. Contamos quantas vezes cada clipe é mostrado, assistido por 3 segundos e usado para jogar. Guardamos os números, não quem.",
    },
    team: "Se você entra na equipe de um estúdio, guardamos que você está nela, o que pode fazer lá e quando entrou. A equipe pode ver seu nome, sua foto e o que você pode fazer, e quem visita a página do estúdio também, a menos que você se esconda lá. Um convite é guardado até você responder ou até ser retirado. Quando você sai, excluímos seu lugar na equipe.",
    moved: "Se você passa um jogo para um estúdio, guardamos que ele era seu antes e quando você passou.",
    editors:
      "Se você muda um jogo de um estúdio, guardamos o que mudou e quando, e a equipe pode ver que foi você. Se um Admin devolve uma mudança, guardamos o que ele escreveu até você enviar de novo. Quando você sai da equipe, seu nome sai do que você mudou.",
    history: [
      "Quando você ou sua equipe muda um jogo, guardamos o que mudou, quando e quem fez. Se foi feito com uma chave criada para um assistente ou um script, guardamos também o nome da chave. Se enviamos arquivos novos do GitHub por eles, guardamos isso. De textos, respostas, preços, cores e da origem dos arquivos, também guardamos o que havia antes. Guardamos quem enviou para análise, quando os jogadores receberam, se conferimos e, se foi desfeito, quando e por quem. Cada mudança fica por até um ano. Em um estúdio, os Admins e quem pode editar veem as mudanças e quem fez. Quando você sai de uma equipe, seu nome e os nomes das suas chaves saem das mudanças de lá.",
      "Se você cria uma chave para um assistente de IA ou um script, guardamos o nome dela, uma cópia embaralhada da chave, para quais jogos ela serve, o que pode fazer, e quando foi criada e usada pela última vez. Excluímos isso quando você remove a chave, muda sua senha, sai dessa equipe ou exclui sua conta. O nome da chave fica nas mudanças que ela fez por até um ano, ou até você sair dessa equipe. Se você pede para enviarmos versões novas do GitHub, guardamos quem ligou isso e quando, a versão mais nova que vimos e quando olhamos. Excluímos isso quando é desligado.",
    ],
    using: [
      "Se você usa o Ruken como um estúdio, guardamos o que você segue, curte ou salva, o que desfaz e quando, por até um ano. Os Admins e as pessoas que podem editar podem ver que foi você. Quando você sai da equipe, seu nome sai disso.",
      "Guardamos qual estúdio você está usando em cada celular ou computador, até você voltar para a sua conta ou sair dela.",
    ],
    notices: {
      keep: "Se você faz jogos, mandamos um e-mail quando algo acontece com eles ou com seu estúdio, como uma pergunta, uma avaliação, uma venda, alguém entrando na sua equipe ou novidades do Ruken. Você escolhe o que mandamos no seu Estúdio. Guardamos o que você escolheu e quando, e quando mandamos novidades pela última vez. Excluímos tudo isso com sua conta.",
      resend:
        "Resend envia nossos e-mails: códigos, avisos sobre sua conta, respostas quando você escreve para a gente e novidades sobre jogos que você faz ou seu estúdio.",
    },
    translations:
      "Quando alguém lê o Ruken em outro idioma, enviamos as palavras públicas daquela página, como a página de um jogo, uma avaliação ou uma conversa, para a Anthropic, cuja IA as traduz. Não enviamos quem as escreveu. Guardamos a tradução até as palavras serem alteradas ou excluídas. A Anthropic não treina a IA dela com elas. Ela as exclui em até 30 dias, a menos que precise guardá-las por mais tempo por causa da lei ou porque violam as regras dela.",
    playerEmails: {
      keep: "Se você tem 18 anos ou mais e um e-mail na sua conta, mandamos um e-mail quando você entra no teste de um jogo, quando sai um jogo da sua lista de desejos ou quando um autor que você segue lança um jogo novo. Você pode desligar cada um em Ajustes. Guardamos o que você escolheu e quando, e quando mandamos essas novidades pela última vez. Excluímos tudo isso com sua conta.",
      resend:
        "Resend envia nossos e-mails: códigos, avisos sobre sua conta, respostas quando você escreve para a gente, novidades sobre seus testes, sua lista de desejos e os autores que você segue, e novidades sobre jogos que você faz ou seu estúdio.",
    },
    paid: [
      "Como você recebe. A Coinflow guarda os dados do seu banco e confere quem você é. Guardamos os 4 últimos números e o país do seu banco, ou o endereço da sua carteira, até você excluir sua conta.",
      "Se você pode receber. Guardamos se a conferência do seu documento passou, se você paga impostos nos EUA ou em outro lugar, e se seu formulário de impostos está pronto. Nunca vemos seu documento nem seu número fiscal. Excluímos isso quando você exclui sua conta.",
    ],
    safe: {
      title: "Como protegemos sua conta",
      bullets: [
        "Contamos as tentativas de cada endereço de internet por pouco tempo, para atrasar quem tenta adivinhar senhas.",
        "Se alguém digita a senha errada de um e-mail ou número vezes demais, pausamos por uma hora o login com esse e-mail ou número. Para isso, guardamos o e-mail ou número embaralhado.",
      ],
    },
    age: {
      title: "Verificação de idade",
      text: `Por enquanto, não há jogos para adultos (${ADULT_AGE}+) no Ruken, então a idade de ninguém é conferida pelo rosto. Se o Didit já conferiu a sua, guardamos a resposta e o dia em que você faz ${ADULT_AGE} anos, nunca a foto nem o documento.`,
    },
    texts: {
      title: "Mensagens de texto",
      bullets: [
        "O Ruken não envia mensagens de texto agora. O Twilio enviou as que mandamos antes.",
        "Guardamos uma nota de que uma mensagem de texto saiu e quando. Essa nota não tem seu número.",
        openIn,
      ],
    },
    membership: {
      title: "Sua assinatura",
      bullets: [
        "Participar é grátis até o lançamento do Ruken. Não pedimos cartão nem forma de pagamento, e nada é enviado a uma empresa de pagamentos.",
        "Guardamos seu plano, se sua assinatura está ativa e quando você se cadastrou. Antes de os planos pagos começarem, vamos atualizar esta página e pedir que você adicione uma forma de pagamento antes de qualquer cobrança.",
      ],
    },
    play: {
      title: "O que você joga",
      beat: (seconds: number) =>
        `Enquanto você joga, seu navegador conta para a gente a cada ${seconds} segundos se você ainda está jogando: a aba está aparecendo, o jogo está na tela e o jogo recebe suas teclas e toques.`,
      bullets: [
        "Cada vez que você toca em Jogar, guardamos qual jogo, quando, e sua conta, se você tiver entrado.",
        "É assim que medimos o tempo de jogo. O tempo de jogo dos membros decide como o dinheiro deles é dividido entre os autores e quais jogos aparecem primeiro no feed.",
        "Os jogos rodam no próprio endereço, separados do Ruken, e nunca veem seu login. Um jogo pode falar com outros sites que o autor informou, e esses sites veem seu endereço de internet, como qualquer site.",
      ],
    },
    feed: {
      title: "Seu feed",
      bullets: [
        'Se você entrou na sua conta, pode dizer ao seu feed do que quer mais e do que quer menos: em um jogo no feed, em Seu feed na sua conta, ou respondendo à pergunta "Acertamos?". Guardamos o que você escolheu, e quando.',
        "Você vê tudo isso em Seu feed, e pode tirar o que quiser. Recomeçar esquece tudo. Desligar Aprender com o que eu vejo faz com que nada novo seja guardado, e ligar de novo começa do zero.",
        "Some quando você exclui sua conta.",
      ],
    },
    clip: {
      title: "O que você faz em um clipe",
      bullets: [
        "Jogos que você curte, salva ou reposta. Quando você toca em Curtir, Salvar ou Repostar em um jogo, guardamos qual jogo, em qual você tocou e quando. Todo mundo vê quantas pessoas curtem um jogo. Seus amigos (pessoas que você segue e que seguem você de volta) também veem seu nome nos jogos que você curte, e sua foto, se você for maior de idade; mais ninguém vê quem. Some quando você toca de novo, ou quando exclui sua conta.",
        "Ver mais ou menos jogos assim. Guardamos qual jogo, o que você escolheu e quando, para mudar seu feed.",
        "Jogos que você denuncia. Se você denuncia um jogo, guardamos qual jogo, o que você disse que estava errado, o que escreveu e quando. Só a equipe do Ruken lê. O autor do jogo nunca vê quem denunciou. Some quando você retira a denúncia, ou quando exclui sua conta.",
        "Quando você toca, seu aparelho envia um código curto para que um toque enviado duas vezes conte uma vez só. Guardamos o código por um dia.",
      ],
    },
    friends: {
      title: "Seguir, amigos e envios",
      bullets: [
        `Autores e jogos que você segue. Guardamos quem e o que você segue e quando. Em uma página pública de um adulto, qualquer pessoa pode abrir as listas de seguidores e de quem ele segue. Se você tem menos de ${ADULT_AGE} anos, só amigos podem abrir as suas. Só você pode ver quais jogos segue. Removemos isso quando você deixa de seguir, ou quando você ou o autor exclui a conta.`,
        "Amigos são pessoas que você segue e que seguem você de volta.",
        "O que os amigos veem. Só amigos podem ver o que você está jogando agora, o que jogou esta semana e o que acabou de conquistar. Os três começam ligados. Você pode desligar cada um em Ajustes.",
        "Pessoas que você bloqueia, silencia ou restringe. Guardamos suas escolhas na lista Pessoas em Ajustes. Nunca contamos à outra pessoa. Silenciar esconde de você o que ela publica. Restringir esconde dela sua atividade. Só ela pode ver as respostas dela às suas avaliações e conversas, além da equipe e do autor do jogo no Estúdio.",
        "Bloquear esconde sua página da conta da pessoa, faz vocês deixarem de se seguir e apaga os jogos e as conversas que vocês compartilharam. Desbloquear não traz nada disso de volta. Um bloqueio só vale para quem entrou na própria conta. Visitantes que não entraram ainda podem ver páginas públicas de adultos.",
        "Jogos que amigos enviam a você. Quando um amigo envia um jogo a você, guardamos quem enviou qual jogo para quem, quando, e quando você viu pela primeira vez. Quando você tira um jogo de Sua vez, nunca contamos a quem enviou. Tudo some quando um de vocês exclui a conta.",
      ],
    },
    wish: {
      title: "Jogos que você quer",
      text: "Em um jogo que ainda não saiu, você pode tocar em Lista de desejos. Guardamos quais jogos você escolheu e quando, e avisamos quando eles saem. Ninguém mais vê sua lista. Os autores veem quantas pessoas adicionaram o jogo deles, nunca quem. Um jogo some quando você o tira da lista, e a lista toda some quando você exclui sua conta.",
    },
    reviews: {
      title: "Avaliações e conversas",
      bullets: [
        "Mostramos suas estrelas e palavras, suas respostas, conversas e comentários com seu nome.",
        "Guardamos as denúncias que você faz sobre uma avaliação, uma resposta, uma conversa ou um comentário, e as denúncias feitas sobre os seus. A equipe vê o que foi denunciado, por quê e quando.",
      ],
    },
    testing: {
      title: "Teste de jogos",
      text: "Quando um jogo ainda não saiu, você pode pedir para testar, e o autor pode convidar você ou mandar um link. Guardamos que você pediu ou entrou, como, o que o autor respondeu e quando. O autor vê seu nome, o endereço da sua página, sua foto e quando você pediu ou entrou. Se você retirar o pedido ou sair do teste, apagamos isso. Se o autor disse não ou encerrou seu teste, guardamos isso até você excluir sua conta. Também guardamos os links de convite dos autores, até os antigos, para que um link antigo ainda abra a página do jogo.",
    },
    makers: {
      title: "Se você faz jogos",
      bullets: [
        "Sua página: o endereço dela, seu nome, uma linha sobre você, sua foto, seus links e suas cores. Valem os mesmos limites de idade de uma página de membro.",
        "Contamos as visitas à sua página e os toques nos seus links. Guardamos os números, não quem.",
        "Seus jogos: os arquivos que copiamos do seu GitHub, seus clipes e suas respostas sobre cada jogo. As notas da equipe sobre cada jogo também são guardadas.",
        "Seu GitHub: quais das suas contas e repositórios do GitHub você deixa o Ruken ler. Lemos neles os arquivos de jogo que você escolher.",
        "O acordo do autor: com qual versão você concordou, e quando. E, de cada jogo, quando você disse que é seu ou que tem permissão.",
        "Se você denuncia a página de um autor, guardamos qual página, seu motivo, o que você escreveu e quando. Só a equipe do Ruken lê a denúncia.",
      ],
    },
    cookies: {
      title: "Os cookies e seu navegador",
      text: "O Ruken não tem cookies para anúncios, nem nenhum que siga você em outros sites. Você pode mudar suas escolhas quando quiser na página de cookies.",
    },
    share: {
      title: "Com quem compartilhamos",
      text: "Estas empresas cuidam de alguns dos seus dados para a gente. O PostHog só faz isso quando você escolhe.",
      after:
        "Não vendemos o que sabemos sobre você e não compartilhamos para anúncios. Então, se seu navegador manda um sinal de “não vender”, não há nada para desligar.",
      bullets: [
        "Cloudflare mantém o site no ar e guarda os arquivos dos jogos, os clipes e as fotos. A rede dela vê seu endereço de internet para levar cada página até você. Também conta as visitas, só quando você escolhe.",
        "Neon guarda nosso banco de dados.",
        `Didit conferia as idades quando o Ruken tinha jogos ${ADULT_AGE}+.`,
        "Twilio enviava nossas mensagens de texto e conferia números de telefone, quando o Ruken enviava mensagens de texto.",
        "Resend envia nossos e-mails: códigos, avisos sobre sua conta e respostas quando você escreve para a gente.",
        "O GitHub permite que o Ruken leia os repositórios que os autores escolhem. Os computadores dele também fazem a cópia noturna do nosso banco de dados.",
        "Sentry ajuda a gente a encontrar erros.",
        "PostHog conta o que as pessoas assistem e tocam, e guarda isso na UE.",
        "Zoho hospeda nossa caixa de e-mail: o que você manda por e-mail e nossas respostas, até excluirmos.",
      ],
    },
    where: {
      title: "Onde ficam seus dados",
      text: "Guardamos seus dados nos Estados Unidos. Algumas das empresas que nos ajudam também trabalham em outros países. As leis de lá podem ser diferentes das suas.",
    },
    police: {
      title: "Polícia e tribunais",
      text: "Só entregamos os dados de alguém à polícia ou a um tribunal quando a lei nos obriga, ou quando alguém pode se machucar gravemente. Avisamos a pessoa antes, a menos que a lei ou a segurança de alguém nos impeça.",
    },
    errors: {
      title: "Erros e contagem",
      text: "Cloudflare e PostHog só contam com Mostra do que as pessoas gostam ligado. Cloudflare conta as visitas. Seu navegador diz a ela qual página você abriu, de qual página você veio, seu tipo de navegador e aparelho, e a rapidez com que a página carregou. Ela descobre seu país pelo seu endereço de internet, e não guarda o endereço. Não usa cookies, e não dá para saber quem você é por isso. PostHog conta o que as pessoas assistem e tocam, e guarda isso na UE. Quando algo quebra nos nossos próprios computadores, Sentry sempre recebe um relatório, sem dizer quem você é. Seu navegador só relata o que quebra com Descobre o que quebra ligado. Você pode usar todo o Ruken com os dois desligados.",
    },
    logs: {
      title: "Registros",
      text: "A rede da Cloudflare vê seu endereço de internet para levar a página até você. O que guardamos sobre uma conta é o que esta página lista acima.",
    },
    long: {
      title: "Por quanto tempo guardamos",
      text: "Enquanto você tem uma conta, guardamos o que esta página lista. Depois que você a exclui, ficam os registros listados em Excluir sua conta.",
    },
    choices: {
      title: "Suas escolhas",
      bullets: [
        'Excluir sua conta: abra Ajustes e depois "Excluir minha conta".',
        'Mudar sua senha: abra Ajustes e depois "Senha".',
        'Remover um computador: abra Ajustes, depois "Onde sua conta está aberta" e depois "Remover" em Seus computadores.',
      ],
    },
    ask: {
      title: "O que você pode pedir",
      text: "Onde quer que more, você pode pedir para ver o que guardamos sobre você, receber uma cópia ou pedir que a gente corrija ou exclua. Peça pela página Contato. Conferimos se é você e respondemos em até 4 semanas. Se você não gostar da nossa resposta, peça para olharmos de novo, ou fale com o órgão de privacidade de onde você mora.",
    },
    under: {
      title: `Menos de ${ADULT_AGE} anos`,
      bullets: [
        `O Ruken é para pessoas com ${ADULT_AGE} anos ou mais. Se você é mais jovem, não pode criar uma conta.`,
        `Se você tem menos de ${ADULT_AGE} anos e já tem uma conta, ela fica bloqueada até você fazer ${ADULT_AGE}. Guardamos o que há nela. Você ainda pode entrar para baixar seus dados ou excluir sua conta.`,
        "Se você já perguntou a um responsável sobre seu feed, guardamos uma cópia embaralhada do número ou e-mail dele, a resposta e quando ele respondeu, até você excluir sua conta.",
        `Se você tem menos de ${ADULT_AGE} anos, ou se não sabemos sua idade, não vê jogos para adultos.`,
        `Se você tem menos de ${ADULT_AGE} anos, sua página é só para amigos. Os outros veem só seu nome, endereço, os números e Seguir. Mais ninguém, nem um amigo, vê sua foto, seu banner ou seus links. Só membros que entraram na conta podem encontrar você em Buscar, e só pelo seu endereço completo.`,
      ],
    },
    delete: {
      title: "Excluir sua conta",
      bullets: [
        `Quando você exclui sua conta, sua assinatura termina na hora. Você sai de todos os lugares, e todo computador que você liberou é removido. Você tem ${DELETION_WAIT_DAYS} dias para mudar de ideia: é só entrar de novo.`,
        `Depois de ${DELETION_WAIT_DAYS} dias, removemos seu número de telefone, e-mail, nome e idade, sua página, foto e links, sua conexão com o GitHub e sua lista de jogos. Os jogos que estão no ar no Ruken continuam no ar, com seus arquivos, clipes e imagens, e o Ruken cuida deles. Seus outros jogos somem, com seus arquivos, clipes e imagens. Se encerramos sua conta para sempre, fica uma cópia embaralhada do seu número de telefone e e-mail. Se trancamos algo seu porque podia causar dano a uma criança, o que copiamos para isso também fica, a menos que tenhamos errado.`,
        "Ao mesmo tempo, removemos seu banner, suas escolhas de seções e as opções de O que os amigos veem. Apagamos bloqueios, silenciamentos e restrições nos dois sentidos.",
        "Alguns registros ficam, sem número de telefone nem e-mail: pagamentos, tempo de jogo, com qual acordo um autor concordou, quando ele disse que um jogo é dele, e que mensagens de texto saíram. Precisamos deles para manter nossos registros de dinheiro certos. O que a equipe decidiu sobre sua conta e por quê, e as notas que a equipe escreveu sobre ela, também ficam. Eles identificam a conta por um código.",
        "Se você fez jogos, o nome e a linha de cada jogo, o repositório do GitHub de onde ele veio e as notas da equipe sobre ele também ficam. O nome de um repositório muitas vezes contém seu nome no GitHub.",
        "Twilio guarda os próprios registros pelas próprias regras.",
        "Cópias de segurança. Toda noite fazemos uma cópia trancada do nosso banco de dados e uma segunda cópia dos arquivos do Ruken, para que uma falha não faça a gente perder tudo. Os computadores do GitHub fazem a primeira, e o Cloudflare guarda as duas. Algo que você exclui pode ficar nessas cópias por até mais 14 dias. Só usamos essas cópias para conferi-las e para recuperar o Ruken depois de uma falha.",
      ],
    },
    changes: {
      title: "Alterações",
      text: "Quando o Ruken muda o que guarda, esta página também muda, e a data lá em cima também.",
    },
    termsLink: "Ler os termos",
    cookiesLink: "Cookies",
    contactLink: "Contato",
    feedLink: "Como o feed funciona",
  },
  storage: {
    consent: { purpose: "Lembra o dia e suas duas escolhas.", duration: "Um ano." },
    language: { purpose: "Lembra o idioma que você escolheu.", duration: "Um ano." },
    video: {
      purpose:
        "Qualidade do vídeo. Guardamos sua escolha neste aparelho para que os clipes toquem do jeito que você escolheu.",
      duration: "Até você apagar.",
    },
    motion: {
      purpose:
        "Animações. Guardamos sua escolha neste aparelho para que as telas se movam, ou fiquem paradas, do jeito que você escolheu.",
      duration: "Até você apagar.",
    },
    session: {
      purpose: "Mantém sua conta aberta.",
      duration: `Até ${sessionDays} dias depois da última vez que você usou o Ruken, ou até você sair.`,
    },
    staff: {
      purpose:
        "Login da equipe. Se você trabalha no Ruken, guardamos um segundo login neste aparelho enquanto você usa as páginas da equipe.",
      duration: `Até ${STAFF_SESSION_SECONDS / 3600} horas, ou até você sair.`,
    },
    signup: {
      purpose: "Mantém seu cadastro em andamento enquanto você digita o código que mandamos por e-mail.",
      duration: `${pendingMinutes} minutos.`,
    },
    posthog: {
      purpose:
        "Deixa o PostHog contar seu navegador uma vez só. Só existe enquanto Mostra do que as pessoas gostam está ligado.",
      duration: "Um ano, ou até você desligar.",
    },
    welcome: {
      purpose: 'Diz "Que bom ver você de novo" uma vez, depois que você desiste de excluir sua conta.',
      duration: `${WELCOME_BACK_MAX_AGE_SECONDS / 60} minutos.`,
    },
  },
  cookiePage: {
    title: "Cookies",
    short: [
      "Alguns cookies mantêm sua conta aberta. Esses ficam sempre ligados.",
      "Outros ajudam a gente a ver o que quebra e do que as pessoas gostam. Você escolhe.",
      "Sem anúncios, então sem cookies de anúncios.",
    ],
    choices: { title: "Suas escolhas" },
    working: {
      title: "Mantém o Ruken funcionando",
      line: "Entrar na conta, seu idioma e suas escolhas de cookies.",
      always: "Sempre ligado",
    },
    breaks: { title: "Descobre o que quebra", line: "Avisa a gente quando uma tela falha, para podermos consertar." },
    likes: {
      title: "Mostra do que as pessoas gostam",
      line: "Conta as visitas e o que as pessoas assistem e tocam. Nunca quem você é.",
    },
    use: {
      title: "Os cookies que usamos",
      text: "O Ruken usa estes cookies para manter tudo funcionando. Você escolhe se o Sentry descobre o que quebra no seu navegador, e se a Cloudflare conta as visitas e o PostHog conta o que as pessoas assistem e tocam.",
    },
    long: {
      title: "Quanto tempo duram",
      text: "Desligar uma opção interrompe essa ferramenta na hora e remove o que ela guardou no seu navegador.",
    },
    saved: "Salvo",
  },
} satisfies LegalWordsShape;
