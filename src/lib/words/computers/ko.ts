import { countsIn } from "../counts.ts";
import type { ComputersWords } from "./shape.ts";

const count = countsIn("ko");

export const words = {
  defaultName: "컴퓨터",
  somewhere: "알 수 없는 곳",
  warning: (here: string) =>
    `지금 위치: ${here}. 방금 직접 ‘npx @ruken/cli sign-in’을 입력하지 않았다면 ‘아니요’를 누르세요.`,
  title: "이 컴퓨터에서 내 Ruken을 쓰게 할까요?",
  type: "컴퓨터에서 내 Ruken을 쓰게 할까요?",
  instructions: "컴퓨터에서 ‘npx @ruken/cli sign-in’을 입력하면 코드가 나와요. 그 코드를 여기에 입력해 주세요.",
  code: "코드",
  named: (name: string) => `컴퓨터가 알려 준 이름: ${name}`,
  from: (place: string, seconds: number) => {
    const long = seconds < 60 ? count(seconds, { other: "#초" }) : count(Math.floor(seconds / 60), { other: "#분" });
    return `${long} 전에 온 요청이에요. 위치: ${place}`;
  },
  caution: "방금 직접 ‘npx @ruken/cli sign-in’을 입력했을 때만 ‘네’를 누르세요.",
  yes: "네",
  no: "아니요",
  done: "이 페이지를 닫고 터미널로 돌아가도 돼요.",
  see: "내 컴퓨터 보기",
  refused: "알겠어요",
  stopped: "그 컴퓨터는 내 Ruken을 쓸 수 없어요.",
  back: "내 계정으로 돌아가기",
  problem: {
    wrong: "코드가 맞지 않아요. ‘npx @ruken/cli sign-in’을 다시 실행해 주세요.",
    ran_out: "코드의 유효 시간이 지났어요. ‘npx @ruken/cli sign-in’을 다시 실행해 주세요.",
    answered: "이미 답한 코드예요. ‘npx @ruken/cli sign-in’을 다시 실행해 주세요.",
    too_many_wrong: "틀린 코드를 너무 많이 입력했어요. 10분 기다렸다가 다시 시도해 주세요.",
    too_many_computers: "컴퓨터가 20대 있어요. 먼저 하나를 삭제해 주세요.",
    too_many_keys: "키가 20개 있어요. 먼저 하나를 삭제해 주세요.",
    no_role: "이제 그 권한은 줄 수 없어요. 무엇을 할 수 있게 할지 다시 골라 주세요.",
    limited: "너무 많이 시도했어요. 한참 기다렸다가 다시 시도해 주세요.",
  },
} satisfies ComputersWords;
