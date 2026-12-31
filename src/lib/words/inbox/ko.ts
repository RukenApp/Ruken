import { countsIn } from "../counts.ts";
import type { InboxWordsShape } from "./shape.ts";

const count = countsIn("ko");
const decision = (thing: string) => ({
  taken_down: `신고한 ${thing} 내려갔어요. 고마워요.`,
  left_up: `신고한 ${thing} 그대로 두기로 했어요. 규칙을 어기지 않았어요. 알려 주셔서 고마워요.`,
});

/** One country's help line. `how` is a whole sentence. */
const help = (how: string, danger: string, call: string, text?: string) => ({
  line: `혼자 견디지 않아도 돼요. 지금 바로 훈련받은 상담사와 이야기할 수 있어요. ${how} 지금 위험한 상황이라면 ${danger}에 전화하세요.`,
  call: `${call} 전화하기`,
  callTo: call.replaceAll(" ", ""),
  text: text && `${text} 문자 보내기`,
  textTo: text?.replaceAll(" ", ""),
});

export const words = {
  locale: "ko",
  title: "알림함",
  alerts: "알림",
  everything: "전체",
  answers: "답변",
  games: "게임",
  new: "새 알림",
  earlier: "이전 알림",
  more: "더 보기",
  loading: "불러오는 중",
  retry: "다시 시도",
  shown: (n: number) => count(n, { other: "알림 #개 표시됨" }),
  empty: "아직 아무것도 없어요",
  emptyHint: "팔로우한 게임에 소식이 생기거나 Ruken이 알려 드릴 것이 있으면 여기에 표시돼요.",
  noAnswers: "아직 답변이 없어요",
  noGames: "아직 게임 소식이 없어요",
  failed: "알림함을 불러오지 못했어요",
  check: "Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.",
  signedOut: "내 알림함",
  signInHint: "로그인하면 팔로우한 게임의 소식을 볼 수 있어요.",
  signIn: "로그인",
  makeAccount: "계정 만들기",
  parentAgreed: "부모님이 동의했어요",
  learns: "이제 피드가 내 게임 취향을 파악해요.",
  parentDeclined: "부모님이 동의하지 않았어요",
  same: "지금처럼 다른 사람들과 똑같은 게임이 보여요. 내 페이지의 ‘내 피드’에서 다시 요청할 수 있어요.",
  talkReply: (name: string) => `${name} 님이 토론에서 답했어요`,
  talk: (game: string, title: string) => `${game} · “${title}”`,
  helpAnswer: (maker: string) => `${maker} 님이 질문에 답했어요`,
  reviewAnswer: (maker: string) => `${maker} 님이 내 리뷰에 답했어요`,
  review: (game: string, n: number) => count(n, { other: `${game} · 내 별 #개 리뷰` }),
  playtest: (game: string) => `${game} 플레이테스트를 할 수 있어요`,
  accepted: (maker: string) => `${maker} 님이 받아 줬어요.`,
  invited: (maker: string) => `${maker} 님이 초대했어요.`,
  out: (game: string) => `${game} 게임이 출시됐어요`,
  wished: "위시리스트에 담아 둔 게임이에요.",
  likedReview: (name: string, n: number) =>
    n === 1 ? `${name} 님이 내 리뷰에 좋아요를 눌렀어요` : count(n, { other: "#명이 내 리뷰에 좋아요를 눌렀어요" }),
  likedTalk: (name: string, n: number) =>
    n === 1 ? `${name} 님이 내 토론에 좋아요를 눌렀어요` : count(n, { other: "#명이 내 토론에 좋아요를 눌렀어요" }),
  likedAnswer: (name: string, n: number) =>
    n === 1 ? `${name} 님이 내 답변에 좋아요를 눌렀어요` : count(n, { other: "#명이 내 답변에 좋아요를 눌렀어요" }),
  update: (game: string) => `${game}에 새 소식이 있어요`,
  follower: (name: string) => `${name} 님이 나를 팔로우해요`,
  page: (handle: string) => `ruken.io/@${handle}`,
  shared: (name: string) => `${name} 님이 토론을 보냈어요`,
  report: "신고를 살펴봤어요",
  // Each with the particle that both sentences above take after it.
  outcomes: {
    game: { taken_down: decision("게임이").taken_down, left_up: decision("게임은").left_up },
    review: { taken_down: decision("리뷰가").taken_down, left_up: decision("리뷰는").left_up },
    talk: { taken_down: decision("토론이").taken_down, left_up: decision("토론은").left_up },
    answer: { taken_down: decision("답변이").taken_down, left_up: decision("답변은").left_up },
    reply: { taken_down: decision("답글이").taken_down, left_up: decision("답글은").left_up },
    help_answer: { taken_down: decision("답변이").taken_down, left_up: decision("답변은").left_up },
  },
  // What a person at Ruken sends someone who may want to hurt themselves (AI moderation spec, section 20). Staff read it before they send it.
  care: {
    title: "Ruken 사람들이 보내는 메시지",
    lines: ["안녕하세요. 써 주신 글 읽었어요. 말해 주셔서 다행이에요. 그 글로 혼나거나 벌받을 일은 없어요."],
    /** Who to call, by country. Someone whose country has none here gets the first. */
    help: {
      US: help("밤낮 언제든 무료로 988에 전화하거나 문자를 보내세요.", "911", "988", "988"),
      AU: help(
        "밤낮 언제든 Lifeline 13 11 14에 전화하거나 0477 13 11 14에 문자를 보내세요.",
        "000",
        "13 11 14",
        "0477 13 11 14",
      ),
      NZ: help("밤낮 언제든 무료로 1737에 전화하거나 문자를 보내세요.", "111", "1737", "1737"),
      JP: help(
        "무료 전화 0120-279-338(후쿠시마에서는 0120-279-226)로 전화하세요. 일본어 상담은 밤낮 언제든 받을 수 있어요. 한국어 상담을 원하면 오전 10시부터 오후 10시 사이에 전화해 2번을 누르세요.",
        "119",
        "0120-279-338",
      ),
    },
    canada: "나이가 어리다면 Kids Help Phone 1-800-668-6868에 전화하거나 686868로 CONNECT라고 문자를 보낼 수도 있어요.",
    more: [
      "할 수 있다면 부모님이나 믿을 수 있는 다른 어른에게 말해 주세요.",
      "이 메시지는 Ruken에서 일하는 사람들이 보냈어요. 여기에 쓴 답은 읽을 수 없으니 위의 번호 중 하나로 전화하거나 문자를 보내 주세요.",
    ],
    /** The last of those where the line takes calls alone. */
    callOnly:
      "이 메시지는 Ruken에서 일하는 사람들이 보냈어요. 여기에 쓴 답은 읽을 수 없으니 위의 번호로 전화해 주세요.",
  },
  refund: (price: string) => `${price}를 돌려드리고 있어요`,
  refundLine: "결제한 방법으로 돌아가요.",
  // The keys are the database's ModerationNoticeKind.
  told: {
    page_report_left_up: "신고한 페이지를 살펴봤어요",
    page_report_taken_down: "신고한 페이지를 살펴봤어요",
    page_taken_down: "Ruken이 내 페이지를 내렸어요",
    page_back: "내 페이지가 다시 올라왔어요",
    picture_refused: "새 사진은 쓸 수 없었어요",
    picture_back: "새 사진이 올라왔어요",
    link_refused: "링크 하나는 쓸 수 없었어요",
    link_back: "링크가 올라왔어요",
    post_hidden: "올린 것 하나를 사람이 살펴볼 때까지 숨겼어요",
    post_back: "다시 올라왔어요",
    message_taken_down: "내가 쓴 글을 내렸어요",
    strike: "경고를 받았어요",
    hold: "계정이 정지됐어요",
    hold_lifted: "계정을 다시 쓸 수 있어요",
    appeal_changed: "다시 살펴보고 결정을 바꿨어요",
    appeal_kept: "다시 살펴봤어요",
  },
  toldBanner: { picture_refused: "새 배너는 쓸 수 없었어요", picture_back: "새 배너가 올라왔어요" },
  toldOther: "Ruken에서 온 소식이 있어요",
  toldMore: {
    page_report_left_up: "규칙을 어기지 않았어요. 알려 주셔서 고마워요.",
    page_report_taken_down: "페이지를 내렸어요. 고마워요.",
    appeal_kept: "결정은 그대로예요.",
    picture_refused: "다른 사진을 고를 수 있어요.",
  },
  pickAgain: "그 사진을 쓸 수 있어요. 다시 골라 주세요.",
  why: (reason: string) => `이유: ${reason}`,
  whys: {
    sexual: "성적인 내용.",
    hateful: "악의적이거나 혐오스러운 내용.",
    copied: "다른 사람 것을 베낌.",
    scam: "사기 또는 나쁜 링크.",
    spam: "스팸.",
    harassment: "누군가를 괴롭힘.",
    child_safety: "허용하지 않는 내용.",
    fraud: "부정행위.",
    threats: "협박.",
    not_for_kids: "어린이에게 적절하지 않은 내용.",
    private_info: "누군가의 개인정보.",
    other: "허용하지 않는 내용.",
  },
  pings: {
    title: "알림 받을 소식",
    hint: "모든 소식은 알림함에 표시돼요. 종 아이콘에 불이 들어올 소식을 골라 주세요.",
    answers: "나에게 온 답변",
    answersHint: "내 리뷰, 토론, 질문에 대한 답변",
    playtests: "플레이테스트 초대",
    playtestsHint: "제작자가 참여를 받아 줬을 때",
    wishlist: "위시리스트 게임 출시",
    updates: "팔로우한 게임의 업데이트",
    updatesHint: "새 버전과 소식",
    likes: "좋아요와 새 팔로워",
    followers: "새 팔로워",
    failed: "저장하지 못했어요. 다시 시도해 주세요.",
  },
} satisfies InboxWordsShape;
