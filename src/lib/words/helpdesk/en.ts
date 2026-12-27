// The staff Help room (Slice 11b), as staff.html#helpq and #chat1 draw it.
export const words = {
  locale: "en",
  title: "Help", line: "Chats the AI helper handed to a person.",
  lists: { nobody: "Nobody's", mine: "Mine", answered: "Answered" }, pick: "Which chats",
  count: (list: string, n: number) => n ? `${list} (${n})` : list,
  order: "Waiting longest first. The first words of each are the AI's guess at what it is.",
  none: { nobody: "All answered", mine: "All answered", answered: "Nothing here yet" },
  noneLine: { nobody: "Nobody is waiting for a person.", mine: "Nothing of yours is open.", answered: "Chats a person answered show up here." }, see: "See Nobody's",
  // Why a person has it. The keys are the database's.
  why: {
    asked: "Asked for a person", unsure: "The AI wasn't sure", money: "Money", account: "Account", danger: "Someone in danger", young: "Under 13", legal: "Law and rights",
    down: "The AI didn't answer", limit: "The AI's limit ran out", off: "The AI helper is off", report: "Reported our answer",
  },
  waiting: (time: string) => `waiting ${time}`, takenBy: (name: string) => `${name} is looking`, takenYou: "you took it", wroteBack: "New answer", open: "Open", answered: "Answered", closed: "Closed", fixed: "Fixed",
  own: { yours: "This is your own chat. Someone else has to answer it.", answer: "They reported an answer you wrote. Someone else has to look at it." },
  soFar: "So far", ai: "Ruken AI", noGist: "The AI said nothing about this one. Read the chat.",
  chat: "The chat", person: (name: string | null) => name ?? "Someone who left", helper: "Ruken helper (AI)", staff: (name: string | null) => name ? `${name} at Ruken` : "A person at Ruken",
  reported: (reason: string) => `Reported: ${reason}`,
  other: (name: string) => `${name} is looking at this one too. Leave it to ${name}, or take it.`,
  // Someone who may be in danger, or is too young. What to do is in How we do it.
  careful: { danger: "Someone may be in danger. Read \"Someone in danger\" in How we do it first.", young: "They may be under 13. Tell the owner before you answer.", legal: "Ask the owner before you answer." },
  yours: "Your answer", write: "Write your answer", drafted: "Drafted by Ruken AI", changed: "Changed by you", draft: "Back to the AI's draft", hint: "They read this in their inbox. Write plainly, and no private details.",
  saved: "Saved answers", savedLine: "These are the answers in Help. Pick one, then change what you need.", insert: "Use this one",
  send: "Send", sent: "Sent. They see it in their inbox. It's in the record.", empty: "Write an answer first.", next: "Next chat",
  hand: "Hand it on", take: "Take it", took: "It's yours. Nobody else will answer it.", money: (name: string) => `To Money (${name})`, handed: (name: string) => `Handed to ${name}. It's off your list.`,
  close: "Close without an answer", closeSure: "Close it without an answer?", closeLine: "They read that this chat is over. They can still say they need help.", closedNow: "Closed without an answer. It's in the record.", again: "Open it again", opened: "It's open again, and it's yours.", busy: "They have another chat open. Answer that one.", withHelper: "They have a newer chat open with the AI helper. Look again once that one is over.",
  marks: "Sending your answer marks it answered.", account: "Open their account", gone: "Their account is gone.",
  changedNow: "This chat changed while you had it open. Look again.", fresh: "Something new was written in this chat. Read it, then answer.",
} as const;
