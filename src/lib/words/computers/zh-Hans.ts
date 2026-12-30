import type { ComputersWords } from "./shape.ts";

export const words = {
  defaultName: "一台电脑",
  somewhere: "未知地点",
  warning: (here: string) => `你在${here}。如果你刚才没有输入npx @ruken/cli sign-in，请按“否”。`,
  title: "让这台电脑使用你的Ruken？",
  type: "让一台电脑使用你的Ruken？",
  instructions: "在你的电脑上输入npx @ruken/cli sign-in。它会显示一个代码。请把代码输入到这里。",
  code: "你的代码",
  named: (name: string) => `它的名称是：${name}`,
  from: (place: string, seconds: number) =>
    `${seconds < 60 ? `${seconds}秒` : `${Math.floor(seconds / 60)}分钟`}前从${place}发出请求。`,
  caution: "只有你自己刚刚输入了npx @ruken/cli sign-in时，才按“是”。",
  yes: "是",
  no: "否",
  done: "你可以关闭此页面，回到终端。",
  see: "查看你的电脑",
  refused: "好的",
  stopped: "那台电脑不能使用你的Ruken。",
  back: "返回账号",
  problem: {
    wrong: "代码不正确。请重新运行npx @ruken/cli sign-in。",
    ran_out: "代码已过期。请重新运行npx @ruken/cli sign-in。",
    answered: "这个代码已经处理过了。请重新运行npx @ruken/cli sign-in。",
    too_many_wrong: "输错代码的次数太多。请等10分钟再试。",
    too_many_computers: "你已经有20台电脑。请先移除一台。",
    too_many_keys: "你已经有20个密钥。请先移除一个。",
    no_role: "你不能再授予这个权限了。请重新选择它能做什么。",
    limited: "尝试次数太多。请过一会儿再试。",
  },
} satisfies ComputersWords;
