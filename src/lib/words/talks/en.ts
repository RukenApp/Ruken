export const words = {
  title: "Talk about it", start: "Start a talk", all: (count: number) => count === 1 ? "All 1 talk" : `All ${count} talks`,
  count: (count: number) => count === 1 ? "1 talk" : `${count} talks`,
  sortLabel: "Sort talks", stop: "Stop",
  empty: "No talks yet", tip: "Ask a question or share a tip.",
  sorts: { busy: "Busy now", newest: "Newest", maker: "From the maker" },
  maker: "Maker", pinned: "Pinned", closed: "Closed by the maker",
  closedBy: (name: string) => `${name} closed this talk. No new replies.`,
  players: (game: string) => `People who play ${game} can reply here.`,
  replies: (count: number) => count === 1 ? "1 reply" : `${count} replies`,
  replying: (name: string) => `Replying to ${name}`,
  more: (count: number, name: string) => `Show ${count} more ${count === 1 ? "reply" : "replies"} to ${name}`,
  started: (when: string) => `started ${when}`, last: (when: string) => `last reply ${when}`,
  signIn: "Sign in to reply", reply: "Reply", change: "Change", changed: "· changed", remove: "Delete",
  name: "Give your talk a name", missing: "Give your talk a name first.", body: "Say more",
  bodyPlaceholder: "Ask a question, share a tip or a funny moment.", bodyHint: "Be kind. Others will read this.",
  post: "Post", posting: "Posting", failed: "Couldn't post. Try again.",
  posted: "Your talk is up", deleted: "Your talk is deleted", hidden: "Ruken took this down.",
  question: "What's it about?", postTalk: "Post my talk", gone: "This talk is gone.", none: "No replies yet",
  edit: "Change your talk", save: "Save changes", cancel: "Cancel", signStart: "Sign in to start a talk",
  playFirst: (game: string) => `Play ${game} first to start a talk.`,
  write: "Write a reply", changing: "Changing your reply", send: "Post reply", share: "Share",
  actionFailed: "That didn't work. Try again.",
  ago: (ms: number) => {
    const minutes = Math.floor(ms / 60000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
    return hours < 48 ? "yesterday" : `${Math.floor(hours / 24)} days ago`;
  },
};
