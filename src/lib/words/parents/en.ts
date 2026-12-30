// The page a teen's parent answers on, from the link we sent them.
export const words = {
  from: " · the link we sent",
  ask: (name: string) => `Can Ruken learn which games ${name} likes?`,
  about: (name: string, age: number | null) =>
    `${name}${age === null ? "" : " is " + age + " and"} asked you. Ruken is a place to watch short game clips and play small games in the browser.`,
  ifYes: "If you say yes",
  ifNo: "If you say no",
  learn: (name: string) => `Ruken learns which games ${name} likes and shows more like them.`,
  same: (name: string) => `${name} can still watch and play. They see the same games as everyone.`,
  note: "If you say yes, you can change it to no with this same link.",
  yes: "Yes, that's fine",
  no: "No thanks",
  said: (date: string) => `You said yes on ${date}.`,
  change: "Change to no",
  thanksYes: "Thanks, you said yes",
  thanksNo: "Thanks, you said no",
  yesDone: (name: string) =>
    `Ruken can now learn which games ${name} likes. You can close this page. To change your answer, open the same link again.`,
  held: "We saved your yes. You can close this page. To change your answer, open the same link again.",
  noDone: (name: string) =>
    `${name} can still watch and play, and see the same games as everyone. You can close this page.`,
  gone: "This link doesn't work anymore",
  ended: "Your teen may have sent you a newer link, deleted their account or turned 18. You can close this page.",
  failed: "That didn't go through. Check your Wi-Fi or data, then try again.",
};
