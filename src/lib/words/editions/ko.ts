import type { EditionWords } from "./shape.ts";

export const words = {
  /** On the game's page. */
  pick: {
    title: "어떤 버전으로 할까요?", everyone: "모두를 위한 버전", usual: "기본 버전", line: (game: string) => `대부분의 사람들이 하는 ${game} 버전이에요.`, play: "플레이",
  },
  card: {
    title: "플레이어가 고르는 버전", everyone: "모두를 위한 버전", these: "이 파일", its: "따로 올린 파일", noFiles: "아직 파일 없음",
    from: (branch: string) => `${branch} 브랜치`, main: "기본 브랜치", adults: "성인 전용", all: "모두를 위한 버전",
    ages: (name: string) => `${name}: 이용 연령 답변이 따로 있어요`, must: "18+로 나와야 해요", says: (age: string) => `이용 연령: ${age}`,
    answer: "답하기", change: "바꾸기", changeOf: (name: string) => `${name} 바꾸기`, add: "버전 추가",
    line: "이름과 파일이 저마다 다른 버전을 원하는 만큼 추가할 수 있어요. 플레이어가 어떤 버전을 할지 골라요. 성인용 버전은 " +
      "나이를 확인받은 사람에게만 보이고, 18세 이상인 제작자만 보낼 수 있어요. Ruken 팀이 공개 전에 하나하나 살펴봐요. " +
      "클립과 사진은 모든 버전이 함께 쓰니 누구나 봐도 괜찮은 것으로 올려 주세요.",
    failed: "다른 버전을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
  },
  add: {
    title: "버전 추가", name: "이름이 뭔가요?", nameHint: "예: 무삭제 버전",
    line: "무엇이 다른지 짧게 알려 주세요", lineHint: "플레이어가 고를 때 읽어요. 예: 피가 더 많고 보스가 더 무서워요.",
    who: "누구를 위한 버전인가요?", everyone: "모두", everyoneLine: "답변으로 정해진 이용 연령에 맞는 사람은 누구나 고를 수 있어요.",
    adults: "성인 전용", adultsLine: "18세 이상임을 확인받은 사람에게만 보여요.",
    young: "성인용 버전은 18세 이상인 제작자만 추가할 수 있어요.", go: "추가하기",
  },
  page: {
    words: "이름과 설명", files: "이 버전의 파일", filesNone: "파일을 어디에서 가져올지 골라 주세요.", get: "이 파일 가져오기", getting: "가져오는 중…", got: "파일을 받았어요.",
    ages: "포함된 내용", agesNone: "어떤 내용이 있는지 알려 주면 Ruken이 이용 연령을 정해요.", save: "저장", saved: "저장했어요.",
    send: "검토 요청하기", sending: "보내는 중…", again: "다시 보내기", play: "해 보기",
    left: "보내기 전에 할 일", needs: { files: "파일을 추가해 주세요.", ages: "어떤 내용이 있는지 알려 주세요.", live: "먼저 게임을 Ruken에 올려 주세요." },
    waiting: "Ruken 팀이 살펴보고 있어요", waitingLine: "모든 버전은 공개하기 전에 Ruken 팀이 살펴봐요. 지금 바꾸면 다시 보내 주세요.",
    waitingAdults: "모든 18+ 버전은 공개하기 전에 Ruken 팀이 살펴봐요. 나이를 확인받은 성인만 이 버전을 할 수 있어요.",
    live: "공개 중", liveLine: "이제 플레이어가 고를 수 있어요.", newer: "내용을 바꿨어요. 다시 보내서 승인받을 때까지 플레이어는 지금 버전을 그대로 써요.",
    draft: "아직 보내지 않음", sentBack: "수정 필요", sent: (days: string) => `${days} 보냄`, since: (days: string) => `플레이어에게 공개: ${days}`,
    off: "버리기", ask: (name: string) => `${name} 버전을 버릴까요?`, askLine: "파일이 삭제되고 더 이상 아무도 플레이할 수 없어요. 되돌릴 수 없어요.",
    keep: "남겨 두기", failed: "저장하지 못했어요. 다시 시도해 주세요.", back: "버전", from: (where: string) => `가져온 곳: ${where}`,
  },
  wrong: {
    name: "이름을 3~40자로 써 주세요.", same: "이미 같은 이름의 버전이 있어요. 다른 이름을 골라 주세요.",
    line: "무엇이 다른지 60자까지 써 주세요.", who: "누구를 위한 버전인지 알려 주세요.",
    fixed: "이미 플레이어가 쓰는 버전이라 대상을 바꿀 수 없어요. 대신 다른 버전을 추가해 주세요.",
    adult: "성인용 버전은 18세 이상인 제작자만 만들 수 있어요.",
    young: "성인용 버전은 18+로 나와야 하는데, 지금은 더 낮은 연령으로 나와요. 모두를 위한 버전으로 만들거나 답변을 바꿔 주세요.",
    old: "18+로 나왔는데 이 버전은 모두를 위한 버전이에요. 대신 성인용 버전을 추가해 주세요.",
    files: "먼저 파일을 추가해 주세요.", ages: "먼저 어떤 내용이 있는지 알려 주세요.", live: "게임이 Ruken에 올라가면 보낼 수 있어요.",
    sites: "게임이 쓰는 웹사이트가 바뀌었어요. 이 버전의 파일을 다시 가져온 다음 보내 주세요.",
    nothing: "플레이어가 이미 쓰고 있는 내용이에요. 먼저 무언가를 바꿔 주세요.", missing: "그 버전을 찾을 수 없어요.", many: "버전이 이미 20개예요. 먼저 하나를 버려 주세요.",
    invalid: "안 됐어요. 다시 시도해 주세요.",
  },
} satisfies EditionWords;
