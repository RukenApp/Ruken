export const notices = {
  usage: "notices | notices set <help|reports|checks|oks|playtesters|reviews|sales|team|talks> <on|off>",
  summary: "See what Ruken emails you about, and turn each on or off.",
  /** @param {string} email */
  to: email => `What we email to ${email}. It all stays in your Studio too.`,
  /** @param {{ kind: string, title: string, on: boolean }} notice */
  notice: ({ kind, title, on }) => `${kind} · ${title} · ${on ? "on" : "off"}`,
};
