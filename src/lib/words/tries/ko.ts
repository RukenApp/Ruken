import type { TryWords } from "./shape.ts";

export const words = {
  title: "먼저 해 보기",
  back: (game: string) => `${game} 홈으로 돌아가기`,
  lede: (game: string) => `휴대폰이나 컴퓨터 어디서든 플레이어와 똑같이 ${game} 게임을 해 볼 수 있어요.`,
  team: "나와 플레이테스터만 이 링크를 열 수 있어요.",
  you: "나만 이 링크를 열 수 있어요.",
  /** The same two for a studio's game. */
  owners: {
    team: "나와 다른 소유자, 플레이테스터만 이 링크를 열 수 있어요.",
    you: "나와 다른 소유자만 이 링크를 열 수 있어요.",
  },
  days: "7일 동안 쓸 수 있어요.",
  stopped: "이 링크는 이제 쓸 수 없어요",
  renew: "체험 링크는 7일 동안 쓸 수 있어요. 공유하려면 새로 만들어 주세요.",
  make: "새 링크 만들기",
  failed: "안 됐어요. 다시 시도해 주세요.",
  copy: "복사",
  play: "여기서 플레이",
  point: "휴대폰 카메라로 비춰 보세요",
  opens: "휴대폰에서 게임이 열려요.",
  code: (game: string) => `휴대폰에서 ${game} 게임을 여는 QR 코드`,
  /** The bar under the game. */
  bar: "체험 중이에요. 여기서 얻거나 산 것은 남지 않아요.",
  phone: "휴대폰에서 해 보기",
  hint: "플레이어보다 먼저 휴대폰으로 해 보세요",
  only: "지금은 플레이테스터만 할 수 있어요",
  soon: (game: string) => `${game} 게임은 아직 출시되지 않았어요.`,
  ask: (maker: string) => `${maker} 님에게 플레이테스트를 신청할 수 있어요.`,
  /** Under Made with, where a game's files are chosen. */
  guide: "짧은 안내",
  askUs: "잘 모르겠나요? 물어보세요",
  asking: "플레이테스트 신청",
  see: "게임 보기",
  old: "체험 링크는 7일 동안 쓸 수 있어요. 링크를 보낸 사람에게 새 링크를 부탁해 보세요.",
  find: "게임 찾기",
} satisfies TryWords;
