// The help chat (Slice 11b), as inbox.html#ruken.gen and site.html#help draw it. What staff read is in ../helpdesk/en.ts.
export const words = {
  locale: "en",
  title: "Ask Ruken",
  lede: "Ruken's helper, an AI, answers first. A person at Ruken takes over if you need one.",
  first: "What do you need help with?", write: "Write here…",
  back: "Write back to Ruken", more: "Add more", reply: "Write back",
  send: "Send to Ruken", sending: "Sending", retry: "Try again",
  notSent: "That didn't send. Your words are still here.", notDone: "That didn't go through. Check your Wi-Fi or data, then try again.",
  many: "That's a lot of messages for one day. You can write again tomorrow.",
  you: "You", helper: "Ruken helper", ai: "AI", thinking: "The helper is writing", person: (name: string | null) => name ? `${name} at Ruken` : "A person at Ruken",
  from: (title: string) => `Read more: ${title}`,
  /** What the helper says when the pages don't have it. */
  unknown: "I don't know that one. Can you tell me a bit more? Or tap I still need help, and a person at Ruken will answer.",
  failed: "The helper couldn't answer", check: "Check your Wi-Fi or data, then try again.", loadFailed: "Your chat didn't load",
  waits: "A person at Ruken has your question now. They'll answer here, and we'll tell you in your inbox.",
  has: (name: string) => `${name} has it. We'll tell you in your inbox when they answer.`,
  fix: "That fixed it", still: "I still need help", fixed: "Glad it's fixed. Thanks for telling us.",
  closed: "This chat is over.", another: "Ask something else",
  report: "Report this answer", reported: "Someone at Ruken will look at it. Your question stays open.",
  /** In the inbox. */
  answered: (name: string | null) => `${name ? `${name} at Ruken` : "A person at Ruken"} answered your question`, about: (question: string) => `Ask Ruken · "${question}"`,
} as const;
