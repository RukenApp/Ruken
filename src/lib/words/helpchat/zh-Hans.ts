import type { HelpChatWordsShape } from "./shape.ts";

export const words = {
  locale: "zh-Hans",
  title: "问问Ruken",
  lede: "先由Ruken的AI助手回答。如果你需要，会有Ruken的工作人员接手。",
  first: "你需要什么帮助？", write: "写在这里…",
  back: "回复Ruken", more: "补充", reply: "回复",
  send: "发送给Ruken", sending: "正在发送", retry: "重试",
  notSent: "没有发送成功。你写的内容还在这里。", notDone: "操作没有成功。请检查Wi-Fi或移动数据，然后重试。",
  many: "今天的消息已经很多了。你明天可以再写。",
  you: "你", helper: "Ruken助手", ai: "AI", thinking: "助手正在输入", person: (name: string | null) => name ? `Ruken的${name}` : "Ruken的工作人员",
  from: (title: string) => `了解更多：${title}`,
  /** What the helper says when the pages don't have it. */
  unknown: "这个我不知道。可以再多告诉我一些吗？或者点“我还需要帮助”，会有Ruken的工作人员回答你。",
  failed: "助手没能回答", check: "请检查Wi-Fi或移动数据，然后重试。", loadFailed: "你的对话没有加载出来",
  waits: "你的问题已转给Ruken的工作人员。对方会在这里回答，我们也会在你的收件箱里通知你。",
  has: (name: string) => `${name}已收到你的问题。有回答时，我们会在你的收件箱里通知你。`,
  fix: "问题解决了", still: "我还需要帮助", fixed: "很高兴问题解决了。谢谢你告诉我们。",
  closed: "这次对话已结束。", another: "问别的问题",
  report: "举报这条回答", reported: "Ruken的工作人员会查看。你的问题会继续保留。",
  /** In the inbox. */
  answered: (name: string | null) => `${name ? `Ruken的${name}` : "Ruken的工作人员"}回答了你的问题`, about: (question: string) => `问问Ruken · “${question}”`,
} satisfies HelpChatWordsShape;
