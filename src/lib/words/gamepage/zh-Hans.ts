import { agoIn } from "../relative-time.ts";
import type { GamePageWords } from "./shape.ts";

export const words = {
  translated: { from: "翻译自英语", original: "显示原文", again: "显示译文" },
  help: (maker: string) => `向${maker}求助`,
  bell: (game: string) => `接收《${game}》的动态`,
  unreposted: "已取消转发",
  comesOut: (date: string, time: string) => `${date} ${time}上线`,
  today: (time: string, hours: number, minutes: number) =>
    `今天${time}上线 · 还有${hours ? `${hours}小时` : ""}${minutes || !hours ? `${minutes}分钟` : ""}`,
  also: "其他",
  needsPad: "在这里玩需要手柄。",
  under: (size: string) => `不到${size}`,
  updated: (when: string) => `${when}更新`,
  ago: agoIn("zh-Hans", "刚刚"),
  comes: "将上线于",
  played: "人玩过",
  noDownload: "无需下载",
  own: { title: "这是你的游戏", line: "你看到的和玩家看到的一样。", edit: "在工作室编辑" },
  retired: "已停用",
  few: "不到10人达成",
  outNow: "现在上线了！它在你的愿望单里。",
  report: {
    review: "举报这条评价",
    answer: "举报这条回复",
    talk: "举报这个讨论",
    reply: "举报这条回复",
    change: "保存更改",
    withdraw: "撤回我的举报",
    reasons: {
      not_for_kids: "不适合儿童",
      hateful: "恶意攻击或仇恨内容",
      scam: "诈骗，或索要密码",
      private_info: "泄露他人的私人信息",
    },
  },
} satisfies GamePageWords;
