import type { ParentsWords } from "./shape.ts";

export const words = {
  from: " · 我们发送的链接",
  ask: (name: string) => `Ruken可以了解${name}喜欢哪些游戏吗？`,
  about: (name: string, age: number | null) =>
    `${name}${age === null ? "" : `今年${age}岁，`}向你发出了请求。在Ruken上，人们可以看简短的游戏片段，也可以在浏览器里玩小游戏。`,
  ifYes: "如果你同意",
  ifNo: "如果你不同意",
  learn: (name: string) => `Ruken会了解${name}喜欢哪些游戏，并展示更多类似的游戏。`,
  same: (name: string) => `${name}仍然可以看片段和玩游戏，看到的游戏和大家一样。`,
  note: "如果你同意了，以后可以用这个链接改为不同意。",
  yes: "可以，我同意",
  no: "我不同意",
  said: (date: string) => `你在${date}表示了同意。`,
  change: "改为不同意",
  thanksYes: "谢谢，你选择了同意",
  thanksNo: "谢谢，你选择了不同意",
  yesDone: (name: string) =>
    `Ruken现在可以了解${name}喜欢哪些游戏了。你可以关闭此页面。要更改答复，请再次打开同一个链接。`,
  held: "我们已保存你的同意。你可以关闭此页面。要更改答复，请再次打开同一个链接。",
  noDone: (name: string) => `${name}仍然可以看片段和玩游戏，看到的游戏和大家一样。你可以关闭此页面。`,
  gone: "这个链接已失效",
  ended: "你的孩子可能给你发了更新的链接、删除了账号，或者已年满18岁。你可以关闭此页面。",
  failed: "没有提交成功。请检查Wi-Fi或移动数据，然后重试。",
} satisfies ParentsWords;
