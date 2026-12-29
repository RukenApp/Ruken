// What people read while Ruken is invite only: the wait list, an invite link, and the front page's own lines about it.
export const words = {
  /** Under the wordmark while Ruken opens. */
  beta: "Private beta",
  only: "Ruken is invite only for now.", sent: "Got an invite? Open the link you were sent.",
  join: "Join the wait list", make: "New here? Join the wait list",
  signUp: {
    invited: "You're invited to Ruken", line: "Sign up, and we'll tell you when you're in.",
    old: "This invite doesn't work any more. Sign up to join the wait list, and we'll tell you when you're in.",
    nophone: { phone: "No account uses this number yet. Check it, or join the wait list.", email: "No account uses this email yet. Check it, or join the wait list." },
  },
  waiting: {
    title: "You're on the wait list", thanks: (name: string) => `Thanks, ${name}.`, few: "We're letting people in a few at a time.",
    /** A text may not reach them, so it isn't promised. */
    phone: "Come back and sign in any time to see if you're in.", email: "We'll email you when you're in.",
    still: "You can still watch every clip.", now: "Got an invite? Open the link you were sent, and you're in right away.",
  },
  home: {
    title: "Invite only for now", line: "We're trying Ruken with a small group first.",
    terms: "Sign in to play. Ruken is invite only for now, and free until launch.",
    cost: { when: "Now, in the private beta", line: "Every game, once you're in." },
  },
} as const;
