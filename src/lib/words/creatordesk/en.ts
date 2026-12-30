// Every word staff read about fan clips and live streams (spec 2026-12-22 slice 10a): the report case, asks to look again, the child safety
// room, the two switches and the Record. What people read is in ../creators, and creators' money is in ../moneydesk. What every report case says,
// as Leave it up and Take it down, is in ../staff and isn't here again. It starts from what staff.html draws.
// Names, days, counts of plays and `ago` come in already written. `place` is Twitch or Kick.
const inRecord = "It's in the record.";
const accounts = (n: number) => (n === 1 ? "1 account" : `${n} accounts`);

export const words = {
  locale: "en",
  heldClip: {
    by: (name: string) => `By ${name}`,
    show: "Put it in the feed",
    back: "Send it back",
    kept: "Keep it out of the feed",
    shown: "It's in the feed. We told its creator.",
    sent: "Sent back. Its creator sees why.",
    why: {
      music: "Music we can't use",
      other_game: "It isn't this game",
      copied: "It's someone else's video",
      not_for_kids: "It isn't OK for kids",
      blurry: "It's too blurry",
      shows_you: "It shows who you are",
    },
  },
  // One reported clip or stream.
  report: {
    lookAgain: "Look again",
    found: "What our AI found",
    fine: "Our AI found nothing wrong.",
    unsure: "Our AI wasn't sure.",
    no: "Our AI found a problem.",
    none: "No AI result.",
    kinds: { clip: "A fan clip", stream: "A live stream" },
    title: { clip: (game: string) => `A fan clip of ${game}`, stream: (game: string) => `A live stream of ${game}` },
    by: (name: string, watched: string) => `By ${name} · watched ${watched === "1" ? "once" : `${watched} times`}`,
    streamBy: (name: string, place: string) => `By ${name}, on ${place}`,
    reported: (n: number) => `Reported by ${accounts(n)}`,
    waiting: (n: number) => (n === 1 ? "1 fan clip or stream reported" : `${n} fan clips and streams reported`),
    // What the accounts that reported it have in common. It is about them, and not about the clip.
    today: (n: number) => (n === 1 ? "1 of them was made today." : `${n} of them were made today.`),
    sameAddress: (n: number) => `${n} of them come from one internet address.`,
    sign: "That can mean one person made them all. How many reports there are decides nothing.",
    show: { clip: "Show the clip", stream: "Open the stream" },
    hide: "Hide it",
    blurred: "It stays blurred and silent until you press.",
    noSound: "This clip has no sound.",
    said: "What they wrote with it",
    live: (ago: string) => `Live now, since ${ago}`,
    over: (from: string, until: string) => `Live from ${from} until ${until}`,
    noFile: "We keep no recording of a stream, so there is nothing to play once it's over.",
    // The keys are the words of `CreatorReport.reason`, as the people who reported it picked them.
    reasons: {
      other_game: "It's not this game",
      not_for_kids: "It's not OK for kids",
      hateful: "It's mean or hateful",
      scam: "It's a scam or asks for passwords",
      copied: "It's someone else's",
      child: "It could harm a child",
      other: "Something else",
    },
    // Someone picked `child`, so it is hidden until this answer.
    harm: {
      clip: "Someone says it could harm a child, so nobody else sees it until you answer.",
      stream: "Someone says it could harm a child, so none of this creator's streams show until you answer.",
      before: (n: number) =>
        n === 1
          ? "A report like this hid something of theirs 1 time before."
          : `Reports like this hid something of theirs ${n} times before.`,
      left: "It shows again, unless something else hides it. Other reports like this from the same people hide nothing until one of theirs is right.",
    },
    leaveLine: "It stays up, and the reports are closed. Nobody is told.",
    downLine: {
      clip: "Nobody else sees it after this. Its creator reads your reason, and can ask once for another look.",
      stream:
        "It stops showing, and so does every stream of theirs until someone lets them show again. They read your reason.",
    },
    // Why it comes down. The keys are the words of `CreatorPost.why`, and the hint is what its creator can do.
    why: {
      music: { label: "Music we can't use", hint: "Use music you made or may use." },
      other_game: { label: "Not this game", hint: "Post it on the right game." },
      copied: { label: "Someone else's video", hint: "Only post video you made." },
      not_for_kids: { label: "Not OK for kids", hint: "Fan clips are for everyone." },
      blurry: { label: "Too blurry", hint: "Send a sharper clip." },
      shows_you: { label: "It shows who they are", hint: "Keep your face, your full name and your school out of it." },
      other: { label: "Something else", hint: "It breaks our rules." },
    },
    strike: "It gives no strike by itself. You can give one from their account.",
    putBack: "Put it back",
    putBackAsk: "Put it back up?",
    putBackDone: { clip: "It's back up. We told its creator.", stream: "It's back as a stream that ended." },
    lock: "This could harm a child",
    lockLine:
      "It's locked at once and only the owner sees it. Tell the owner now. Don't save it, don't send it to anyone, and don't tell the account.",
    locked: "Locked. Only the owner sees it now.",
    deleted: "Its creator deleted it, so there is nothing to decide.",
    changed: "This changed since you opened it. Look at it again.",
    there: (place: string) => `Report it on ${place}`,
    thereLine: (place: string) => `We can only stop showing it. Only ${place} can end it.`,
  },
  // After one of a creator's streams was taken down or locked, none of theirs shows until one person presses this. The press answers for that
  // stream alone: `others` is while another one still stops them, and `locked` while the Owner has to answer first.
  streams: {
    off: (name: string) => `None of ${name}'s streams show`,
    since: (ago: string, name: string) => `Since ${ago}, by ${name}`,
    on: "Let streams show again",
    ask: (name: string) => `Let ${name}'s streams show again?`,
    line: "The next time they go live, it shows, unless another stream of theirs still stops them. The one that was taken down stays down.",
    stay: "Keep them off",
    done: `Their streams show again. We told them. ${inRecord}`,
    others: `This stream doesn't stop them any more. Another one of theirs still does, so none of their streams show yet. ${inRecord}`,
    locked: "This stream is locked, so the owner answers first.",
  },
  // In Look again, beside the kinds in ../staff.
  lookAgain: {
    kind: "A fan clip",
    change: "Put it back up",
    keep: "Keep it down",
    gone: "Its creator deleted it meanwhile, so it can't go back up.",
  },
  // In the child safety room, beside what it says of a maker's clip and of words.
  childSafety: {
    kinds: { fan_clip: "A fan clip", stream: "A live stream" },
    fact: { channel: "Channel", live: "Live", watched: "Watched", caption: "What they wrote with it" },
    ofFan: {
      already: "This clip was already reported. Type the same number here.",
      sureLate: "We keep the clip you saw. If it's still in the post, we lock it again.",
      late: "Did you report it after all? Type the number while the details are still here. We keep this clip and its details.",
    },
    ofStream: {
      already: "This stream was already reported. Type the same number here.",
      show: "Show the stream details",
      hide: "Hide the details",
      picture: "The stream details",
      readFirst: "If you think it isn't harm, open the stream details first.",
      sureLate: "We lock this stream again. Their streams stay off until someone lets them show again.",
      late: "Did you report it after all? Type the number while the details are still here. We keep the stream details.",
    },
    noFile: "A stream leaves no file. We kept who it was, where, in which game and when.",
    deleted: "Its creator deleted it. We keep it for this case.",
    // What "This isn't harm" does, by where it goes back to.
    goes: {
      shown: "It goes back up once every size of it is made again.",
      sent_back: "It goes back to its creator as sent back. Nobody else sees it.",
      taken_down: "It was taken down before, so it stays down.",
      deleted: "Its creator deleted it, so nothing goes back. We delete our copy with the details.",
      ended: "It goes back as a stream that ended. Their streams stay off until someone lets them show again.",
    },
    went: {
      shown: "It's being made again, and then it's back up.",
      sent_back: "Closed. It's with its creator again, as sent back.",
      taken_down: "Closed. It stays down.",
      deleted: "Closed. Its creator had deleted it, so nothing went back.",
      ended: "Closed. It's back as a stream that ended.",
    },
  },
  // On the Set up page, as the switches in ../staff. `theySee` is what people read meanwhile.
  switches: {
    fan_clips: {
      title: "Fan clip uploads",
      line: "Members can post fan clips",
      ask: "Turn fan clip uploads off?",
      off: "Nobody can post a new fan clip. Clips already up stay.",
      theySee: "Posting fan clips is off for a bit.",
      back: "Turn fan clip uploads back on?",
      on: "Members can post fan clips again. Our AI checks each one as before.",
    },
    live_streams: {
      title: "Live streams",
      line: "Twitch and Kick streams show on Ruken",
      ask: "Turn live streams off?",
      off: "Twitch and Kick streams stop showing everywhere on Ruken. Fan clips stay.",
      theySee: "Your streams don't show on Ruken right now.",
      back: "Turn live streams back on?",
      on: "Streams show again while their creators are live.",
    },
  },
  // What a line of the Record is about, and the one thing here that ../staff has no sentence for.
  record: {
    about: {
      clip: (game: string | null) => (game === null ? "a fan clip" : `a fan clip of ${game}`),
      stream: (game: string | null) => (game === null ? "a live stream" : `a live stream of ${game}`),
      streams: (name: string | null) => (name === null ? "someone's streams" : `the streams of ${name}`),
    },
    streamsOn: (who: string, about: string) => `${who} let ${about} show again`,
  },
};
