import type { PickingWords } from "./shape.ts";

export const words: PickingWords = {
  file: {
    pick: "파일을 고르거나 여기에 끌어다 놓으세요",
    drop: "여기에 놓으세요",
    going: (percent: number) => `올리는 중, ${percent}%`,
    stop: "중지",
    up: "올렸어요",
    failed: "올리지 못했어요.",
    another: "다른 파일 고르기",
    why: {
      tooLong: "영상이 너무 길어요. 1분이 안 되는 영상을 골라 주세요.",
      tooShort: "영상이 너무 짧아요. 5초가 넘는 영상을 골라 주세요.",
      tooBig: "파일이 너무 커요. 더 작은 파일을 골라 주세요.",
      cantOpen: "열 수 없는 파일이에요. 다른 파일을 골라 주세요.",
      noIndex: ".zip 파일의 맨 위에 index.html 파일이 없어요. 넣은 다음 다시 골라 주세요.",
    },
  },
  crop: {
    smaller: "작게",
    bigger: "크게",
    label: "내 사진",
    move: "누른 다음 화살표로 옮기세요. 마음에 들면 다시 누르세요.",
  },
  price: {
    youGet: (amount: string) => `약 ${amount} 받아요`,
    countries: "나라별 가격 보기",
  },
};
