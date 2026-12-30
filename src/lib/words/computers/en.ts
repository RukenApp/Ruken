// Letting a computer use an account, at /me/link, and what the terminal is told.
export const words = {
  defaultName: "A computer",
  somewhere: "somewhere we can't tell",
  warning: (here: string) => `You're in ${here}. If you didn't just type npx @ruken/cli sign-in, press No.`,
  title: "Let this computer use your Ruken?",
  type: "Let a computer use your Ruken?",
  instructions: "Type npx @ruken/cli sign-in on your computer. It shows a code. Type that code here.",
  code: "Your code",
  named: (name: string) => `It calls itself: ${name}`,
  from: (place: string, seconds: number) => {
    const n = seconds < 60 ? seconds : Math.floor(seconds / 60);
    return `Asked from ${place}, ${n} ${seconds < 60 ? "second" : "minute"}${n === 1 ? "" : "s"} ago.`;
  },
  caution: "Only press Yes if you just typed npx @ruken/cli sign-in yourself.",
  yes: "Yes",
  no: "No",
  done: "You can close this page and go back to your terminal.",
  see: "See your computers",
  refused: "No problem",
  stopped: "That computer can't use your Ruken.",
  back: "Back to your account",
  problem: {
    wrong: "That code isn't right. Run npx @ruken/cli sign-in again.",
    ran_out: "That code ran out. Run npx @ruken/cli sign-in again.",
    answered: "That code has already been answered. Run npx @ruken/cli sign-in again.",
    too_many_wrong: "Too many wrong codes. Wait 10 minutes and try again.",
    too_many_computers: "You have 20 computers. Remove one first.",
    too_many_keys: "You have 20 keys. Remove one first.",
    no_role: "You can't give that any more. Pick what it can do again.",
    limited: "Too many tries. Wait a while and try again.",
  },
};
