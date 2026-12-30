import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { CreatorsWords } from "./shape.ts";

// The same three rules as in en.ts, which tests/lib/words/creators.test.ts holds: no line says when something will happen (but for how long we keep an
// unlinked channel), none says or hints why a post is being checked, and none says that a person looks at every clip.
const count = countsIn("ko");
const connection = "Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.";
const didntSend = "보내지 못했어요. " + connection;
const retry = "다시 시도";
const tell = "알림함으로 알려 드릴게요.";
const looks = "모든 팬 클립은 다른 사람에게 보이기 전에 Ruken AI가 먼저 봐요.";
const length = "팬 클립은 15~60초여야 해요.";
const nobodyElse = "지금은 다른 사람이 볼 수 없어요.";
const clips = (n: number) => count(n, { other: "클립 #개" });
const fanClips = (n: number) => count(n, { other: "팬 클립 #개" });

export const words = {
  locale: "ko",
  connection,
  retry,
  loading: "불러오는 중",
  failed: "불러오지 못했어요",
  missing: "여기에 없어요.",
  limited: "너무 여러 번 했어요. 조금 기다렸다가 다시 시도해 주세요.",
  changed: "연 뒤에 내용이 바뀌었어요. 다시 확인해 주세요.",
  places: { twitch: "Twitch", kick: "Kick" },

  tile: {
    title: "크리에이터 스튜디오",
    count: fanClips,
    linked: (places: string) => `${places} 연결됨`,
    both: "Twitch와 Kick",
    /** After how many there are. */ waiting: "검토 대기 중",
    empty: {
      both: "좋아하는 게임의 클립을 올리고 Twitch나 Kick 방송을 보여 주세요.",
      clips: "좋아하는 게임의 클립을 올려 보세요.",
      streams: "Twitch나 Kick 방송을 보여 주세요.",
    },
    post: "팬 클립 올리기",
    link: "방송 연결하기",
  },

  home: {
    title: "크리에이터 스튜디오",
    studio: "스튜디오로 돌아가기",
    studioName: "스튜디오",
    back: "크리에이터 스튜디오로 돌아가기",
    post: "팬 클립 올리기",
    clips: "내 팬 클립",
    streams: "내 방송",
    /** Links one. */ link: "연결",
    none: "아직 팬 클립이 없어요",
    noneLine: "좋아하는 게임의 클립을 올려 보세요. 내 이름과 함께 피드에 나와요.",
    streamsLine: "Ruken 게임을 하면서 Twitch나 Kick에서 방송하면, 사람들이 피드에서 내 방송을 볼 수 있어요.",
    live: (place: string) => `지금 ${place}에서 방송 중이에요`,
    liveLine: (game: string) => `플레이 중인 게임: ${game}. 사람들이 피드와 게임 페이지에서 내 방송을 볼 수 있어요.`,
    see: "보기",
    notHere: (place: string) => `${place}에서 방송 중이지만 Ruken에는 나오지 않아요`,
    notHereWhy: {
      game: "방송을 허용하는 Ruken 게임을 플레이하고 있지 않아서 Ruken에 나오지 않아요.",
      grown_ups: "모두를 위한 방송이 아니라고 표시되어 있어서 Ruken에 나오지 않아요.",
      unsure: "모두를 위한 방송인지 알 수 없어서 Ruken에 나오지 않아요.",
    },
    how: "방송하면서 Ruken에서 게임을 플레이하면 여기에 방송이 표시돼요.",
  },

  // Where one of your clips stands. Beside `checking` the page says nothing else, whatever it is checked for.
  state: {
    draft: "작성 중",
    making: "준비하는 중",
    failed: "안 됐어요",
    waiting: "검토 대기 중",
    shown: "피드에 나오는 중",
    "sent-back": "수정 필요",
    "asked-again": "재검토 요청함",
    "taken-down": "내려감",
    hidden: "숨김",
    checking: "이 클립을 확인하고 있어요",
  },
  why: {
    sexual: { what: "성적인 내용이 보이거나 들려요.", fix: "그 부분을 빼고 다시 보내 주세요." },
    violence: { what: "피가 너무 많이 나오거나 잔인해요.", fix: "그 부분을 빼고 다시 보내 주세요." },
    hateful: { what: "악의적이거나 혐오스러워요.", fix: "팬 클립은 모두가 봐요. 그 부분을 빼고 다시 보내 주세요." },
    scam: { what: "사기처럼 보이거나 비밀번호를 물어봐요.", fix: "그 부분을 빼고 다시 보내 주세요." },
    private_info: { what: "누군가의 개인정보가 드러나 있어요.", fix: "이름, 번호, 주소를 빼고 다시 보내 주세요." },
    not_for_kids: {
      what: "어린이에게 적절하지 않아요.",
      fix: "팬 클립은 모두가 봐요. 그 부분을 빼고 다시 보내 주세요.",
    },
    other_game: { what: "고른 게임이 아니에요.", fix: "이 게임의 클립을 고르거나, 맞는 게임을 골라 올려 주세요." },
    unsure: { what: "이 클립은 확실히 판단하기 어려웠어요.", fix: "영상의 다른 부분으로 해 보세요." },
    music: { what: "쓸 수 없는 음악이 있어요.", fix: "노래를 빼거나 직접 만든 음악을 넣고 다시 보내 주세요." },
    copied: { what: "다른 사람의 영상이에요.", fix: "직접 만든 영상만 올려 주세요." },
    blurry: { what: "너무 흐려서 잘 안 보여요.", fix: "더 선명한 영상을 보내 주세요." },
    shows_you: { what: "내가 누구인지 드러나요.", fix: "얼굴, 실명, 학교가 나오지 않게 하고 다시 보내 주세요." },
    other: { what: "규칙에 어긋나요.", fix: "다른 클립으로 해 보세요." },
  },
  broke: {
    too_short: `너무 짧아요. ${length}`,
    too_long: `너무 길어요. ${length}`,
    too_slow: "이 클립은 준비하는 데 너무 오래 걸렸어요. 다른 클립으로 해 보세요.",
    unreadable: "이 영상을 열 수 없어요. 영상으로 다시 저장한 다음 골라 주세요.",
    ours: "클립을 준비하지 못했어요. 다시 시도해 주세요.",
  },

  clip: {
    back: "내 팬 클립",
    of: (game: string) => `${game} 팬 클립`,
    by: (maker: string) => `제작: ${maker}`,
    play: "내 클립 재생",
    noSound: "소리가 없는 클립이에요.",
    sent: (ago: string) => `${ago} 보냄`,
    tell,
    looks,
    draft: "멈춘 곳부터 이어서 하세요.",
    goOn: "계속하기",
    sentBack: "돌려보낸 이유",
    takenDown: "내린 이유",
    pickAnother: "다른 영상 고르기",
    // `game` is one sentence for a game that is off, a maker who takes no clips, a game for older players and a block, so nobody
    // can tell from it that they were blocked. `else` is for every other reason that isn't theirs to know.
    hidden: {
      game: (game: string) =>
        `지금은 ${game}에 내 클립이 나오지 않아서 다른 사람이 볼 수 없어요. 상황이 바뀌면 저절로 다시 나와요.`,
      ready: "클립을 다시 준비하고 있어요. " + nobodyElse,
      else: nobodyElse,
    },
    watched: (shown: string) => `${shown}번 시청됨`,
    tapped: (shown: string) => `플레이 ${shown}번 눌림`,
    likes: (shown: string) => `좋아요 ${shown}개`,
    see: "피드에서 보기",
    share: "공유하기",
    remove: "클립 삭제",
    removed: "클립을 삭제했어요",
    notRemoved: "삭제하지 못했어요. " + connection,
    askAgain: "재검토 요청하기",
    dontAgree: "동의하지 않나요?",
  },

  post: {
    title: "팬 클립 올리기",
    at: (n: number, of: number) => `${of}단계 중 ${n}단계`,
    back: "뒤로",
    next: "다음",
    toGame: "고른 게임으로 돌아가기",
    toClip: "클립으로 돌아가기",
    signIn: "로그인하고 팬 클립 올리기",
    age: "먼저 생년월일을 알려 주세요",
    young: "18세가 되면 팬 클립을 올릴 수 있어요.",
    closed: "지금은 잠시 팬 클립을 올릴 수 없어요.",
    rest: "팬 클립이 잠시 쉬고 있어요. 내일 다시 시도해 주세요.",
    limit: {
      going: (n: number) =>
        n === 1
          ? "지금 처리 중인 클립이 1개 있어요. 끝날 때까지 기다렸다가 다음 클립을 올려 주세요."
          : `지금 처리 중인 클립이 ${n}개 있어요. 하나가 끝날 때까지 기다렸다가 다음 클립을 올려 주세요.`,
      hour: (n: number) => `지난 한 시간 동안 ${clips(n)}를 올렸어요. 조금 쉬었다가 다음 클립을 올려 주세요.`,
      day: (n: number) => `오늘 ${clips(n)}를 올렸어요. 내일 다시 시도해 주세요.`,
      everyone: "오늘은 클립이 많이 들어왔어요. 내일 다시 시도해 주세요.",
      kept: (n: number) => `${fanClips(n)}가 있어요. 가질 수 있는 만큼 다 찼어요. 새로 올리려면 하나를 삭제해 주세요.`,
    },
    game: {
      title: "어떤 게임인가요?",
      search: "게임 검색",
      hint: "클립에 나오는 게임을 검색해 주세요.",
      none: (typed: string) => `“${typed}” 게임이 없어요. 철자를 확인해 주세요.`,
      failed: "검색하지 못했어요. " + connection,
      played: "플레이한 게임",
      off: "팬 클립 꺼짐",
      isOff: (game: string) => `${game}: 팬 클립을 받지 않아요`,
      isOffLine: (maker: string) => `${maker} 님이 이 게임의 팬 클립을 껐어요.`,
      // For a block and for a game they are too young for. It never says which.
      no: "이 게임의 클립은 올릴 수 없어요",
      another: "다른 게임 고르기",
    },
    file: {
      title: (game: string) => `${game} 클립을 추가해 주세요`,
      again: (game: string) => `${game} 클립을 새로 골라 주세요`,
      againLine: "쓴 글은 그대로 있어요. 새 클립이 이전 클립을 대신해요.",
      line: "휴대폰이나 컴퓨터에 있는 편집한 영상, 15~60초. 세로든 가로든 괜찮아요. 직접 만들지 않은 노래는 안 돼요.",
      pick: "영상 고르기",
      another: "다른 영상 고르기",
      sending: "클립 보내는 중",
      part: (percent: string) => `${percent} 보냄`,
      stop: "중지",
      stopped: "중지해서 아무것도 보내지 않았어요.",
      failed: "보내지 못했어요",
      failedLine: connection,
      ready: "준비됐어요",
      shape: { upright: "세로", wide: "가로" },
      about: (shape: string, time: string) => `${shape} · ${time}`,
      is: (minutes: number, seconds: number) =>
        `길이: ${[minutes !== 0 && count(minutes, { other: "#분" }), (minutes === 0 || seconds !== 0) && count(seconds, { other: "#초" })].filter(Boolean).join(" ")}`,
      tooLong: `${length} 더 짧게 잘라서 다시 골라 주세요.`,
      tooShort: `${length} 더 긴 영상을 골라 주세요.`,
      unreadable: "이 영상을 열 수 없어요",
      unreadableLine: "휴대폰이나 편집 프로그램에서 영상으로 다시 저장한 다음 골라 주세요.",
      tooBig: "영상이 너무 커요",
      tooBigLine: (most: string) => `팬 클립은 ${most}까지 올릴 수 있어요. 더 짧거나 작게 만들어서 다시 시도해 주세요.`,
      // Only in a preview, never on the live site.
      sample: "여기서는 Ruken의 샘플 클립만 보낼 수 있어요.",
      daily: "오늘 이 클립에 영상을 5개 추가했어요. 내일 다시 시도해 주세요.",
      total: "이 클립에 영상을 20개 추가했어요. 삭제하고 새로 시작해 주세요.",
    },
    say: {
      title: "하고 싶은 말을 써 보세요 (선택)",
      hint: "무엇을 했는지나 팁 같은 것",
      seen: "클립과 함께 사람들에게 보여요.",
      left: (n: string, of: string) => `${of}자 중 ${n}자`,
      most: (of: string) => `${of}자까지 쓸 수 있어요.`,
      preview: "피드에서 보이는 모습",
      yours: "직접 만들었고 공유해도 되는 것만 올려 주세요.",
      // Under 18. The first is what others see, and the second only while creators can earn.
      young: "다른 사람에게는 닉네임만 보이고, 사진은 보이지 않아요.",
      money: "이 클립으로 돈을 벌어도 18세가 되기 전에는 지급할 수 없어요.",
      wait: "아직 클립을 보내는 중이에요. 이 페이지를 닫지 마세요.",
      send: "검토 요청하기",
      sending: "보내는 중…",
      failed: didntSend,
    },
    sent: { title: "검토를 요청했어요", line: `${looks} ${tell}`, another: "하나 더 올리기" },
  },

  // Linking Twitch or Kick. What they read before they go there is what they say yes to.
  channel: {
    preview: {
      title: (place: string) => `${place} 연결해 보기`,
      line: "가짜 채널을 골라 주세요. Ruken 안에서만 쓰여요.",
      no: "거절하기",
      down: "장애 상황 해 보기",
    },
    title: "방송하는 곳을 연결하세요",
    line: "내 방송을 Ruken에서 플레이 중인 게임 옆에 보여 줘요. 내 이름과 보고 있는 사람 수도 함께 나와요.",
    sees: "Ruken은 거기서 이름, 방송 중인지 여부, 방송 제목, 보고 있는 사람 수만 볼 수 있어요. 글을 올리거나 무언가를 바꿀 수 없어요.",
    link: (place: string) => `${place} 연결하기`,
    opens: (place: string) => `${place} 화면이 열리면 허용해 주세요`,
    young: "18세가 되면 방송을 연결할 수 있어요.",
    asking: (place: string) => `${place}에서 허용해 주세요. 여기서 기다리고 있을게요.`,
    cancel: "취소",
    linked: (place: string) => `${place} 연결됨`,
    unlinked: (place: string) => `${place} 연결 해제됨`,
    is: {
      none: "연결 안 됨",
      linked: "연결됨",
      "on-air": "방송 중",
      "not-here": "방송 중, Ruken에는 안 나옴",
      stopped: "표시 안 됨",
    },
    wrong: {
      failed: (place: string) =>
        `${place}: 연결하지 못했어요. Wi-Fi나 데이터를 확인하고 다시 시도한 다음, ${place}에서 허용해 주세요.`,
      said_no: (place: string) => `${place}에서 거절해서 아무것도 연결되지 않았어요.`,
      stale: (place: string) => `시간이 너무 오래 걸렸어요. ‘${place} 연결하기’를 다시 눌러 주세요.`,
      taken: (place: string) =>
        `그 ${place} 계정은 다른 회원과 연결되어 있어요. ${place}에 내 계정으로 로그인하고 다시 시도해 주세요.`,
      down: (place: string) => `${place}: 응답이 없어요. 나중에 다시 시도해 주세요.`,
      kept: (place: string) => `지금은 그 ${place} 계정을 연결할 수 없어요.`,
    },
    gone: (place: string) => `더 이상 ${place} 계정을 찾을 수 없어요. 다시 연결해 주세요.`,
    // `reported` is while a person has to look, and `off` once one of their streams was taken down or is being checked: it says no more than that.
    reported: "누군가 내 방송을 신고해서 사람이 먼저 살펴봐요.",
    off: "지금은 내 방송이 Ruken에 나오지 않아요.",
    offLine: tell,
    unlink: {
      go: "연결 해제",
      ask: (place: string) => `${place} 연결을 해제할까요?`,
      line: "내 방송이 더 이상 Ruken에 나오지 않아요. 언제든 다시 연결할 수 있어요.",
      keeps: "지금 숨기고 7일 뒤에 삭제해요. 아직 사람이 살펴봐야 할 방송이 있으면, 살펴볼 때까지 보관해요.",
      stay: "연결 유지하기",
      failed: (place: string) => `${place}: 연결을 해제하지 못했어요. ${connection}`,
    },
  },

  feed: {
    fanClip: "팬 클립",
    live: "라이브",
    liveNow: "지금 방송 중",
    more: "더 보기",
    less: "접기",
    who: (name: string) => `${name} 님의 페이지. ${name} 님이 만들었어요. 게임 제작자가 올린 것이 아니에요.`,
    watching: (shown: string) => `${shown}명 시청 중`,
    watchingSaid: (shown: string) => `지금 방송 중, ${shown}명 시청 중`,
    ago: agoIn("ko", "방금"),
    was: (name: string, place: string) => `${name} 님이 ${place}에서 방송했어요`,
    ended: (ago: string) => `${ago} 종료`,
    watch: "여기서 보기",
    watchOn: (place: string) => `${place}에서 보기`,
    openOn: (place: string) => `${place}에서 열기`,
    // What a shared link shows. Never whose it is.
    preview: { clip: "Ruken의 팬 클립", stream: "Ruken의 라이브 방송" },
    report: { clip: "이 클립 신고하기", stream: "이 방송 신고하기" },
    notForMe: "관심 없어요",
    stop: {
      clip: (name: string) => `${name} 님의 클립 그만 보기`,
      stream: (name: string) => `${name} 님의 방송 그만 보기`,
    },
    stopLine: "이 사람의 클립과 방송이 내 피드에 나오지 않아요.",
    stopped: (name: string) => `이제 ${name} 님의 클립과 방송이 피드에 나오지 않아요.`,
    gone: "더 이상 올라와 있지 않아요.",
  },

  // Watch here. Nothing of Twitch's loads before the first press.
  viewer: {
    title: (name: string) => `${name} 님, 방송 중`,
    on: (place: string) => `${place}에서 방송 중`,
    wasOn: (place: string) => `${place}에서 방송했어요`,
    back: "피드로 돌아가기",
    first: (place: string) => `방송은 ${place}에서 재생되고, 내 기기에 쿠키가 남을 수 있어요.`,
    loading: "방송을 불러오는 중",
    narrow: "여기서 보려면 휴대폰을 가로로 돌려 주세요.",
    wont: "방송이 재생되지 않아요",
    wontLine: connection,
    over: (name: string) => `${name} 님의 방송이 끝났어요`,
    overLine: (game: string) => `봐 주셔서 고마워요. 한 번만 누르면 ${game} 게임을 할 수 있어요.`,
    play: (game: string) => `${game} 플레이`,
  },

  // `child` hides the post until a person has looked, and the card doesn't say so.
  report: {
    clip: "이 팬 클립 신고하기",
    stream: "이 방송 신고하기",
    aboutClip: (name: string, game: string) => `${name} 님의 팬 클립 · ${game}`,
    aboutStream: (name: string, place: string, game: string) => `${name} 님, ${place}에서 방송 중 · ${game} 플레이 중`,
    reasons: {
      clip: {
        other_game: "이 게임이 아니에요",
        child: "어린이에게 해가 될 수 있어요",
        not_for_kids: "어린이에게 적절하지 않아요",
        hateful: "악의적이거나 혐오스러워요",
        scam: "사기이거나 비밀번호를 물어봐요",
        copied: "다른 사람의 클립이에요",
        other: "다른 이유",
      },
      stream: {
        other_game: "이 게임이 아니에요",
        child: "어린이에게 해가 될 수 있어요",
        not_for_kids: "어린이에게 적절하지 않아요",
        hateful: "악의적이거나 혐오스러워요",
        scam: "사기이거나 비밀번호를 물어봐요",
        copied: "다른 사람의 방송이에요",
        other: "다른 이유",
      },
    },
    // Their first report was answered, and they say a second time that it could harm a child.
    told: "어린이에게 해가 될 수 있다고 이미 알려 주셨어요. 살펴보고 있어요.",
    secret: "누가 신고했는지 상대에게 절대 알리지 않아요.",
    there: (place: string) => `${place}에도 신고하기`,
    thereLine: (place: string) => `방송을 끝낼 수 있는 곳은 ${place}뿐이에요.`,
  },

  game: {
    title: { both: "팬 클립과 방송", clips: "팬 클립", streams: "라이브 방송" },
    none: "아직 팬 클립이 없어요",
    first: "첫 클립을 올려 보세요.",
    noStreams: "지금 방송 중인 사람이 없어요.",
    post: "팬 클립 올리기",
    mine: {
      both: "내 게임의 팬 클립과 방송이 켜져 있어요.",
      clips: "내 게임의 팬 클립이 켜져 있어요.",
      streams: "내 게임의 라이브 방송이 켜져 있어요.",
    },
    mineOff: {
      both: "내 게임의 팬 클립과 방송이 꺼져 있어요.",
      clips: "내 게임의 팬 클립이 꺼져 있어요.",
      streams: "내 게임의 라이브 방송이 꺼져 있어요.",
    },
    change: "바꾸기",
  },

  // On someone's page. `own` is what they read on their own.
  profile: {
    clips: "팬 클립",
    streams: "방송",
    noClips: "아직 팬 클립이 없어요",
    noClipsLine: "팬 클립이 여기에 표시돼요.",
    live: (place: string) => `${place}에서 방송 중`,
    playing: (game: string) => `${game} 플레이 중`,
    notLive: "지금은 방송 중이 아니에요",
    opens: (place: string) => `${place} 화면이 열려요`,
    own: {
      row: "크리에이터 스튜디오",
      rowLine: "내 팬 클립",
      none: "아직 연결한 방송이 없어요",
      noneLine: "Twitch나 Kick을 연결하면 여기에 표시돼요.",
      link: "Twitch나 Kick 연결하기",
      change: "연결 또는 해제",
      line: "Ruken 게임 방송은 방송하는 동안 피드에 나와요.",
    },
    mute: "이 사람의 팬 클립과 방송을 내 피드에서 숨겨요.",
    muted: "이 사람의 팬 클립과 방송이 내 피드에 나오지 않아요.",
  },

  // One switch does both, and while only one is open its words speak of nothing else.
  maker: {
    title: "피드",
    music: "게임 음악을 공유하면 안 된다면 꺼 주세요.",
    up: (n: number) => (n === 0 ? "아직 없어요." : count(n, { other: "클립 #개가 올라와 있어요." })),
    away: (game: string) => `Ruken에서 ${game} 게임이 내려가 있는 동안 숨겨져요.`,
    off: "끄기",
    stay: "켜 두기",
    failed: "저장하지 못했어요. " + connection,
    both: {
      title: "팬 클립과 방송",
      on: (game: string) => `회원이 ${game} 클립을 올리고 방송할 수 있어요. 클립은 Ruken AI가 먼저 하나씩 확인해요.`,
      isOff: "꺼짐. 팬 클립은 숨겨져 있고 방송은 나오지 않아요. 켜면 다시 나와요.",
      ask: "팬 클립과 방송을 끌까요?",
      hidden: (n: number) =>
        count(n, { other: "꺼짐. 클립 #개가 숨겨져 있고 방송은 나오지 않아요. 켜면 다시 나와요." }),
      line: (game: string) =>
        `아무도 ${game} 클립을 새로 올릴 수 없고, 이미 올라온 클립은 숨겨지고, 방송도 더 이상 나오지 않아요. 언제든 다시 켜면 다시 나와요.`,
    },
    clips: {
      title: "팬 클립",
      on: (game: string) => `회원이 ${game} 클립을 올릴 수 있어요. Ruken AI가 먼저 하나씩 확인해요.`,
      isOff: "꺼짐. 팬 클립이 숨겨져 있어요. 켜면 다시 나와요.",
      ask: "팬 클립을 끌까요?",
      line: (game: string) =>
        `아무도 ${game} 클립을 새로 올릴 수 없고, 이미 올라온 클립은 숨겨져요. 언제든 다시 켜면 다시 나와요.`,
    },
    streams: {
      title: "라이브 방송",
      on: (game: string) => `회원이 Twitch나 Kick에서 ${game} 게임을 방송하면 Ruken에 나와요.`,
      isOff: "꺼짐. 방송이 나오지 않아요. 켜면 다시 나와요.",
      ask: "라이브 방송을 끌까요?",
      line: (game: string) => `${game} 방송이 더 이상 Ruken에 나오지 않아요. 언제든 다시 켜면 다시 나와요.`,
    },
    // To every maker with a game, before anybody can post.
    told: {
      title: "내 게임에 팬 클립이 생겨요",
      line: "회원이 내 게임의 짧은 클립을 올릴 수 있게 돼요. 게임마다 켜져 있고, 스튜디오의 게임 페이지에서 끌 수 있어요.",
    },
  },

  // `streams_stopped` never says why.
  notice: {
    shown: "팬 클립이 피드에 올라갔어요.",
    sent_back: "팬 클립을 피드에 올릴 수 없었어요.",
    failed: "팬 클립을 쓸 수 없었어요.",
    taken_down: "팬 클립이 내려갔어요.",
    streams_stopped: "지금은 내 방송이 Ruken에 나오지 않아요.",
    streams_on: "내 방송이 Ruken에 다시 나와요.",
    of: (game: string) => `내 ${game} 클립`,
  },
} satisfies CreatorsWords;
