const decision = (thing: string) => ({
  taken_down: `The ${thing} you reported was taken down. Thank you.`,
  left_up: `The ${thing} you reported stays up. It doesn't break our rules. Thank you for telling us.`,
});

/** One country's help line. */
const help = (how: string, danger: string, call: string, text?: string) => ({
  line: `You don't have to carry this alone. You can talk to a trained person right now, ${how}. If you're in danger right now, call ${danger}.`,
  call: `Call ${call}`, callTo: call.replaceAll(" ", ""),
  text: text && `Text ${text}`, textTo: text?.replaceAll(" ", ""),
});

export const words = {
  locale: "en",
  title: "Inbox", alerts: "Alerts", everything: "Everything", answers: "Answers", games: "Games",
  new: "New", earlier: "Earlier", more: "Show more", loading: "Loading", retry: "Try again",
  shown: (n: number) => n === 1 ? "1 notice shown" : `${n} notices shown`,
  empty: "Nothing here yet", emptyHint: "When someone answers you, or a game you follow has news, it shows up here.",
  noAnswers: "No answers yet", noGames: "No game news yet",
  failed: "Your inbox didn't load", check: "Check your Wi-Fi or data, then try again.",
  signedOut: "Your inbox", signInHint: "Sign in to see answers to you and news about games you follow.",
  signIn: "Sign in", makeAccount: "Make an account",
  parentAgreed: "Your parent said yes", learns: "Your feed now learns which games you like.",
  parentDeclined: "Your parent said no", same: "You still see the same games as everyone. You can ask again from Your feed on your page.",
  talkReply: (name: string) => `${name} answered you in a talk`,
  talk: (game: string, title: string) => `${game} · "${title}"`,
  helpAnswer: (maker: string) => `${maker} answered your question`,
  reviewAnswer: (maker: string) => `${maker} answered your review`,
  review: (game: string, n: number) => `${game} · your ${n}-star review`,
  playtest: (game: string) => `You can playtest ${game}`,
  accepted: (maker: string) => `${maker} said yes.`,
  invited: (maker: string) => `${maker} invited you.`,
  out: (game: string) => `${game} is out now`, wished: "It was on your wishlist.",
  likedReview: (name: string, n: number) => n === 1 ? `${name} liked your review` : `${n} people liked your review`,
  likedTalk: (name: string, n: number) => n === 1 ? `${name} liked your talk` : `${n} people liked your talk`,
  likedAnswer: (name: string, n: number) => n === 1 ? `${name} liked your answer` : `${n} people liked your answer`,
  update: (game: string) => `${game} has an update`,
  follower: (name: string) => `${name} started following you`,
  page: (handle: string) => `ruken.io/@${handle}`,
  shared: (name: string) => `${name} sent you a talk`,
  report: "We looked at your report",
  outcomes: {
    game: decision("game"), review: decision("review"), talk: decision("talk"),
    answer: decision("answer"), reply: decision("answer"), help_answer: decision("answer"),
  },
  // What a person at Ruken sends someone who may want to hurt themselves (AI moderation spec, section 20). Staff read it before they send it.
  care: {
    title: "A message from the people at Ruken",
    lines: [
      "Hi. We read what you wrote, and we're glad you said it. You're not in trouble.",
    ],
    /** Who to call, by country. Someone whose country has none here gets the first. Each number was read on its own site on 2026-12-27. */
    help: {
      US: help("for free, day or night: call or text 988", "911", "988", "988"),
      AU: help("day or night: call Lifeline on 13 11 14, or text 0477 13 11 14", "000", "13 11 14", "0477 13 11 14"),
      NZ: help("for free, day or night: call or text 1737", "111", "1737", "1737"),
      JP: help("for free: call 0120-279-338, or 0120-279-226 from Fukushima. Someone answers in Japanese day and night. To ask for English, press 2 between 10 am and 10 pm", "119", "0120-279-338"),
    },
    canada: "If you're young, you can also call Kids Help Phone at 1-800-668-6868, or text CONNECT to 686868.",
    more: [
      "If you can, tell a parent or another adult you trust.",
      "This message comes from the people who work at Ruken. We can't read an answer here, so please call or text one of the numbers above.",
    ],
    /** The last of those where the line takes calls alone. */
    callOnly: "This message comes from the people who work at Ruken. We can't read an answer here, so please call the number above.",
  },
  refund: (price: string) => `${price} is on its way back`, refundLine: "It goes back to how you paid.",
  // What Ruken decided about them. The keys are the database's ModerationNoticeKind. `whys` is for what isn't on
  // their page: the profile words say why a page, a picture or a link went.
  told: {
    page_report_left_up: "We looked at a page you reported", page_report_taken_down: "We looked at a page you reported",
    page_taken_down: "Ruken took your page down", page_back: "Your page is back up",
    picture_refused: "We couldn't use your new picture", picture_back: "Your new picture is up",
    link_refused: "We couldn't use one of your links", link_back: "Your link is up",
    post_hidden: "We hid something of yours until a person looks", post_back: "It's back up",
    message_taken_down: "We took down something you wrote",
    strike: "You got a warning", hold: "Your account was paused", hold_lifted: "Your account is back",
    appeal_changed: "We looked again and changed our call", appeal_kept: "We looked again",
  },
  toldBanner: { picture_refused: "We couldn't use your new banner", picture_back: "Your new banner is up" },
  toldOther: "There's news from Ruken",
  toldMore: {
    page_report_left_up: "It doesn't break our rules. Thank you for telling us.",
    page_report_taken_down: "It's down. Thank you.", appeal_kept: "Our call stands.",
    picture_refused: "You can pick another.",
  },
  // A picture's file goes when it is refused, so a changed call can't put it up by itself.
  pickAgain: "You can use that picture. Pick it again.",
  why: (reason: string) => `Why: ${reason}`,
  whys: {
    sexual: "sexual content.", hateful: "being mean or hateful.", copied: "copying someone else.",
    scam: "a scam or a bad link.", spam: "spam.", harassment: "going after someone.",
    child_safety: "something we don't allow.", fraud: "fraud.", threats: "threats.", not_for_kids: "not OK for kids.",
    private_info: "someone's private info.", other: "something we don't allow.",
  },
  pings: {
    title: "What pings you", hint: "Everything shows in your inbox. Pick what lights up the bell.",
    answers: "Answers to you", answersHint: "To your reviews, talks and questions",
    playtests: "Playtest invites", playtestsHint: "When a maker lets you in",
    wishlist: "Wishlist games coming out", updates: "Updates to games you follow", updatesHint: "New versions and news",
    likes: "Likes and new followers", failed: "That didn't save. Try again.",
  },
} as const;
