import type { MovesWords } from "./shape.ts";

export const words = {
  locale: "ko",
  title: "게임을 스튜디오로 옮기기",
  back: "내 게임",
  row: "게임을 스튜디오로 옮기기",
  bring: "내 게임을 여기로 옮기기",
  line: "플레이어의 저장 데이터, 리뷰, 팔로워는 그대로 남아요. 출시된 게임은 계속 출시된 상태예요.",
  which: "어떤 게임인가요?",
  where: "어느 스튜디오로 옮길까요?",
  what: "달라지는 점",
  changes: {
    owners:
      "스튜디오 소유자는 게임의 모든 것을 바꾸고 플레이어가 나에게 보낸 질문을 읽을 수 있어요. 나머지 팀원은 통계를 볼 수 있고, 편집할 수 있는 사람은 페이지를 바꿀 수 있어요.",
    page: "게임 페이지에는 스튜디오가 만들었다고 나와요. 내 팔로워는 그대로 나를 팔로우하고, 토론에 쓴 글에도 내 이름이 남아요. 내가 차단한 사람은 이 게임에서는 더 이상 차단되지 않아요.",
    history:
      "기록도 함께 옮겨져서, 소유자와 편집할 수 있는 사람이 누가 무엇을 바꿨는지 볼 수 있어요. 내 게임용 키로는 더 이상 열 수 없고, 스튜디오의 키로 열 수 있어요.",
    github: "파일을 GitHub에서 가져온다면, 새 파일을 보내기 전에 스튜디오에서 GitHub를 연결해 주세요.",
  },
  go: "옮기기",
  busy: "옮기는 중",
  ask: (game: string, studio: string) => `${game} 게임을 ${studio} 스튜디오로 옮길까요?`,
  askLine: "그때부터 게임은 스튜디오의 것이 돼요. 다시 가져올 수 없어요.",
  keep: "그대로 두기",
  moved: "옮겼어요. 이제 게임이 여기에 있어요.",
  /** Why a game stays where it is, under its name. */
  stays: {
    waiting: "지금 검토하고 있어요. 끝나면 옮길 수 있어요.",
    down: "Ruken이 내린 게임이라 옮길 수 없어요.",
    money: "수익이 난 게임은 아직 옮길 수 없어요.",
  },
  noGames: "옮길 수 있는 내 게임이 없어요.",
  noStudio: "먼저 스튜디오가 필요해요. 스튜디오를 만든 다음 여기로 돌아와 주세요.",
  start: "새 스튜디오 만들기",
} satisfies MovesWords;
