import { agoIn } from "../relative-time.ts";
import type { Counted } from "../counts.ts";

// Every word people read about fan clips and live streams (spec 2026-12-22 slice 10a): the Creator studio, the three steps of a post,
// linking Twitch or Kick, a post in the feed and on its own address, a game's page, a profile, a maker's switch and the inbox.
// The staff's are in ../creatordesk, what creators earn is in ../money, and how many play now is in ../en.ts. Each starts from what the mockups draw.
// Three rules, which tests/lib/words/creators.test.ts holds: nothing says when something will happen, but for how long
// we keep an unlinked channel, nothing says or hints why a post is being checked, and nothing says that a person looks at every clip, because our AI does.
// Names, days, counts and `ago` come in already written for the person's language. `place` is one of `places`.
const connection = "Check your Wi-Fi or data, then try again.";
const didntSend = "It didn't send. " + connection;
const retry = "Try again";
const tell = "We'll tell you in your inbox.";
const looks = "Our AI looks at every fan clip before others see it.";
const length = "Fan clips are 15 to 60 seconds.";
const nobodyElse = "Nobody else can see it right now.";
const some = (n: number, one: string, more: string) => (n === 1 ? `1 ${one}` : `${n} ${more}`);
// A count comes twice where its words change with it: as it is written, and as the number.
const times = (shown: string, n: number) => (n === 1 ? "once" : `${shown} times`);

export const words = {
  locale: "en",
  connection,
  retry,
  loading: "Loading",
  failed: "This didn't load",
  missing: "This isn't here.",
  limited: "You've done that a lot. Wait a little, then try again.",
  changed: "This changed since you opened it. Look at it again.",
  places: { twitch: "Twitch", kick: "Kick" },

  // The tile on the Studio's home. `clips` and `streams` are for while only one of the two is open.
  tile: {
    title: "Creator studio",
    count: (n: number) => some(n, "fan clip", "fan clips"),
    linked: (places: string) => `${places} linked`,
    both: "Twitch and Kick",
    /** After how many there are. */ waiting: "waiting for a check",
    empty: {
      both: "Post clips of games you love, and show your Twitch or Kick streams.",
      clips: "Post clips of games you love.",
      streams: "Show your Twitch or Kick streams.",
    },
    post: "Post a fan clip",
    link: "Link your stream",
  },

  home: {
    title: "Creator studio",
    studio: "Back to Studio",
    studioName: "Studio",
    back: "Back to the Creator studio",
    post: "Post a fan clip",
    clips: "Your fan clips",
    streams: "Your streams",
    /** Links one. */ link: "Link",
    none: "No fan clips yet",
    noneLine: "Post a clip of a game you love. It shows in the feed with your name on it.",
    streamsLine: "Go live on Twitch or Kick while you play a Ruken game, and people see your stream in the feed.",
    live: (place: string) => `You're live on ${place}`,
    liveLine: (game: string) => `Playing ${game}. People see your stream in the feed and on the game's page.`,
    see: "See it",
    // Live there, and not here. The reasons are what they can change, and nothing else. All but `game` are words of `CreatorChannel.answer`.
    notHere: (place: string) => `Live on ${place}, but not on Ruken`,
    notHereWhy: {
      game: "You're not playing a Ruken game that allows streams, so it doesn't show on Ruken.",
      grown_ups: "Your stream is marked as not for everyone, so it doesn't show on Ruken.",
      unsure: "We can't tell if your stream is for everyone, so it doesn't show on Ruken.",
    },
    how: "Play the game on Ruken while you stream, and your stream shows up here.",
  },

  // Where one of your clips stands. The keys are `data-post`. Beside `checking` the page says nothing else, whatever it is checked for.
  state: {
    draft: "Not finished",
    making: "Getting it ready",
    failed: "It didn't work",
    waiting: "Waiting for a check",
    shown: "In the feed",
    "sent-back": "Sent back",
    "asked-again": "Asked to look again",
    "taken-down": "Taken down",
    hidden: "Hidden",
    checking: "We're checking this clip",
  },
  // Why one was sent back or taken down. The keys are the words of `CreatorPost.why`. `fix` is only for one that was sent back, because a new clip can take its place.
  why: {
    sexual: { what: "It shows or says something sexual.", fix: "Take that part out, then send it again." },
    violence: { what: "It's too bloody or cruel.", fix: "Take that part out, then send it again." },
    hateful: {
      what: "It's mean or hateful.",
      fix: "Fan clips are for everyone. Take that part out, then send it again.",
    },
    scam: { what: "It looks like a scam or asks for passwords.", fix: "Take that part out, then send it again." },
    private_info: {
      what: "It shares someone's private info.",
      fix: "Take out names, numbers and addresses, then send it again.",
    },
    not_for_kids: {
      what: "It isn't OK for kids.",
      fix: "Fan clips are for everyone. Take that part out, then send it again.",
    },
    other_game: {
      what: "It isn't the game you picked.",
      fix: "Pick a clip of this game, or post yours under the right one.",
    },
    unsure: { what: "We couldn't be sure about this one.", fix: "Try another part of your video." },
    music: { what: "It has music we can't use.", fix: "Take the song out, or use music you made, then send it again." },
    copied: { what: "It's someone else's video.", fix: "Only post video you made." },
    blurry: { what: "It's too blurry to see.", fix: "Send a sharper one." },
    shows_you: {
      what: "It shows who you are.",
      fix: "Keep your face, your full name and your school out of it, then send it again.",
    },
    other: { what: "It breaks our rules.", fix: "Try another clip." },
  },
  // Why one couldn't be made. The keys are the database's FanClipFailure. Only `ours` is our fault.
  broke: {
    too_short: `It's too short. ${length}`,
    too_long: `It's too long. ${length}`,
    too_slow: "This clip took too long to get ready. Try another one.",
    unreadable: "We can't open this video. Save it again as a video, then pick it.",
    ours: "We couldn't get this clip ready. Try again.",
  },

  // One of your clips, on its own page and as a row of the list.
  clip: {
    back: "Your fan clips",
    of: (game: string) => `Fan clip of ${game}`,
    by: (maker: string) => `by ${maker}`,
    play: "Play your clip",
    noSound: "This clip has no sound.",
    sent: (ago: string) => `Sent ${ago}`,
    tell,
    looks,
    draft: "Pick up where you stopped.",
    goOn: "Go on",
    sentBack: "Why we sent it back",
    takenDown: "Why we took it down",
    pickAnother: "Pick another video",
    // Under Hidden. `game` is one sentence for a game that is off, a maker who takes no clips, a game for older players and a block, so nobody
    // can tell from it that they were blocked. `else` is for every other reason that isn't theirs to know.
    hidden: {
      game: (game: string) =>
        `${game} doesn't show your clip right now, so nobody else sees it. If that changes, it's back by itself.`,
      ready: "Getting your clip ready again. " + nobodyElse,
      else: nobodyElse,
    },
    // How often, and never who.
    watched: (shown: string, n: number) => `Watched ${times(shown, n)}`,
    tapped: (shown: string, n: number) => `Play tapped ${times(shown, n)}`,
    likes: (shown: string, n: number) => (n === 1 ? "1 like" : `${shown} likes`),
    see: "See it in the feed",
    share: "Share",
    remove: "Delete clip",
    removed: "Clip deleted",
    notRemoved: "It didn't delete. " + connection,
    // The shared appeal card opens for a sent-back upload or a takedown.
    askAgain: "Ask to look again",
    dontAgree: "Don't agree?",
  },

  post: {
    title: "Post a fan clip",
    at: (n: number, of: number) => `${n} of ${of}`,
    back: "Back",
    next: "Next",
    toGame: "Back to the game you picked",
    toClip: "Back to your clip",
    signIn: "Sign in to post a fan clip",
    age: "Tell us your birthday first",
    young: "You can post fan clips when you're 18.",
    // A staff pause and an unavailable check. Say when to try again without promising a reopening date.
    closed: "Posting fan clips is off for a bit.",
    rest: "Fan clips are taking a break. Try again tomorrow.",
    limit: {
      going: (n: number) =>
        n === 1
          ? "You have 1 clip on the way. Wait until it's done, then post the next one."
          : `You have ${n} clips on the way. Wait until one is done, then post the next one.`,
      hour: (n: number) =>
        `You've posted ${some(n, "clip", "clips")} in the last hour. Take a break, then post the next one.`,
      day: (n: number) => `You've posted ${some(n, "clip", "clips")} today. Try again tomorrow.`,
      everyone: "Lots of clips came in today. Try again tomorrow.",
      kept: (n: number) =>
        `You have ${some(n, "fan clip", "fan clips")}, and that's the most you can keep. Delete one to post another.`,
    },
    game: {
      title: "Which game is it?",
      search: "Search games",
      hint: "Search for the game in your clip.",
      none: (typed: string) => `No game called "${typed}". Check how it's spelled.`,
      failed: "Search didn't work. " + connection,
      played: "Games you played",
      off: "Fan clips off",
      isOff: (game: string) => `${game} isn't taking fan clips`,
      isOffLine: (maker: string) => `${maker} turned fan clips off for this game.`,
      // For a block and for a game they are too young for. It never says which.
      no: "You can't post a clip of this game",
      another: "Pick another game",
    },
    file: {
      title: (game: string) => `Add your clip of ${game}`,
      again: (game: string) => `Pick a new clip of ${game}`,
      againLine: "Your words stay. The new clip takes the place of the old one.",
      line: "An edited video from your phone or computer, 15 to 60 seconds. Upright or wide. No songs you didn't make.",
      pick: "Pick a video",
      another: "Pick another video",
      sending: "Sending your clip",
      part: (percent: string) => `${percent} sent`,
      stop: "Stop",
      stopped: "You stopped it, so nothing was sent.",
      failed: "It didn't send",
      failedLine: connection,
      ready: "Ready",
      shape: { upright: "Upright", wide: "Wide" },
      about: (shape: string, time: string) => `${shape} · ${time}`,
      // How long it is comes in as minutes and seconds, and a 0 isn't said.
      is: (minutes: number, seconds: number) =>
        `It's ${[minutes !== 0 && some(minutes, "minute", "minutes"), (minutes === 0 || seconds !== 0) && some(seconds, "second", "seconds")].filter(Boolean).join(" ")}`,
      tooLong: `${length} Cut it shorter, then pick it again.`,
      tooShort: `${length} Pick a longer one.`,
      unreadable: "We can't open this video",
      unreadableLine: "Save it again as a video from your phone or editor, then pick it.",
      tooBig: "This video is too big",
      tooBigLine: (most: string) => `Fan clips can be up to ${most}. Make it shorter or smaller, then try again.`,
      // Only in a preview, never on the live site.
      sample: "Only Ruken's sample clips can be sent here.",
      daily: "You've added 5 videos to this clip today. Try again tomorrow.",
      total: "You've added 20 videos to this clip. Delete it and start a new one.",
    },
    say: {
      title: "Say something, if you like",
      hint: "Like what you did, or a tip",
      seen: "People see this with your clip.",
      left: (n: string, of: string) => `${n} of ${of} letters`,
      most: (of: string) => `Up to ${of} letters.`,
      preview: "How it looks in the feed",
      yours: "Post only what you made and can share.",
      // Under 18. The first is what others see, and the second only while creators can earn.
      young: "Others see your nickname with it, and no picture of you.",
      money: "If this clip earns money, we can't pay you before you're 18.",
      wait: "Your clip is still sending. Keep this page open.",
      send: "Send for a check",
      sending: "Sending…",
      failed: didntSend,
    },
    sent: { title: "Sent for a check", line: `${looks} ${tell}`, another: "Post another" },
  },

  // Linking Twitch or Kick. What they read before they go there is what they say yes to.
  channel: {
    preview: {
      title: (place: string) => `Try linking ${place}`,
      line: "Choose a pretend channel. This stays on Ruken.",
      no: "Say no",
      down: "Try an outage",
    },
    title: "Link where you stream",
    line: "We show your live stream on Ruken, beside the game you're playing, with your name and how many are watching.",
    sees: "We only see your name there, whether you're live, your stream's title and how many are watching. We can't post or change anything.",
    link: (place: string) => `Link ${place}`,
    opens: (place: string) => `Opens ${place} so you can say yes`,
    young: "You can link a stream when you're 18.",
    asking: (place: string) => `Say yes on ${place}. We're waiting for you here.`,
    cancel: "Cancel",
    linked: (place: string) => `${place} linked`,
    unlinked: (place: string) => `${place} unlinked`,
    is: {
      none: "Not linked",
      linked: "Linked",
      "on-air": "Live now",
      "not-here": "Live, not on Ruken",
      stopped: "Not showing",
    },
    // Why nothing was linked.
    wrong: {
      failed: (place: string) =>
        `${place} didn't link. Check your Wi-Fi or data, then try again, and say yes on ${place}.`,
      said_no: (place: string) => `You said no on ${place}, so nothing is linked.`,
      stale: (place: string) => `That took too long. Press Link ${place} again.`,
      taken: (place: string) =>
        `That ${place} is linked to another member. Sign in to ${place} as you, then try again.`,
      down: (place: string) => `${place} isn't answering. Try again later.`,
      kept: (place: string) => `You can't link that ${place} right now.`,
    },
    gone: (place: string) => `We can't find your ${place} any more. Link it again.`,
    // None of their streams show. `reported` is while a person has to look, and `off` once one of their streams was taken down or is being checked: it says no more than that.
    reported: "Someone reported your stream, so a person looks at it first.",
    off: "Your streams don't show on Ruken right now.",
    offLine: tell,
    unlink: {
      go: "Unlink",
      ask: (place: string) => `Unlink ${place}?`,
      line: "Your streams stop showing on Ruken. You can link it again any time.",
      keeps:
        "We hide it now and delete it after 7 days. If a person still has to look at a stream of yours, we keep it until they have.",
      stay: "Keep it linked",
      failed: (place: string) => `${place} didn't unlink. ${connection}`,
    },
  },

  // A post in the feed, on its own address and in the lists of what you liked, saved and reposted.
  feed: {
    fanClip: "Fan clip",
    live: "LIVE",
    liveNow: "Live now",
    more: "more",
    less: "less",
    who: (name: string) => `${name}'s page. ${name} made this. It isn't from the game's maker.`,
    watching: (shown => `${shown} watching`) as Counted,
    watchingSaid: (shown => `Live now, ${shown} watching`) as Counted,
    ago: agoIn("en", "just now"),
    was: (name: string, place: string) => `${name} was live on ${place}`,
    ended: (ago: string) => `ended ${ago}`,
    watch: "Watch here",
    watchOn: (place: string) => `Watch on ${place}`,
    openOn: (place: string) => `Open on ${place}`,
    // What a shared link shows. Never whose it is.
    preview: { clip: "A fan clip on Ruken", stream: "A live stream on Ruken" },
    // Under More. Both of the last two are one press: it hides everything they post from this person's feed.
    report: { clip: "Report this clip", stream: "Report this stream" },
    notForMe: "Not interested",
    stop: {
      clip: (name: string) => `Stop showing ${name}'s clips`,
      stream: (name: string) => `Stop showing ${name}'s streams`,
    },
    stopLine: "Their clips and streams won't show in your feed.",
    stopped: (name: string) => `You won't see ${name}'s clips or streams in your feed.`,
    gone: "This one isn't up any more.",
  },

  // Watch here. Nothing of Twitch's loads before the first press.
  viewer: {
    title: (name: string) => `${name}, live`,
    on: (place: string) => `Live on ${place}`,
    wasOn: (place: string) => `Was live on ${place}`,
    back: "Back to the feed",
    first: (place: string) => `${place} plays this, and may keep cookies on your device.`,
    loading: "Loading the stream",
    narrow: "Turn your phone sideways to watch here.",
    wont: "This stream won't play",
    wontLine: connection,
    over: (name: string) => `${name}'s stream ended`,
    overLine: (game: string) => `Thanks for watching. ${game} is one tap away.`,
    play: (game: string) => `Play ${game}`,
  },

  // The rest of the card is `report`, in ../en.ts, without its last line. `child` hides the post until a person has looked, and the card doesn't say so.
  report: {
    clip: "Report this fan clip",
    stream: "Report this stream",
    aboutClip: (name: string, game: string) => `${name}'s fan clip · of ${game}`,
    aboutStream: (name: string, place: string, game: string) => `${name}, live on ${place} · playing ${game}`,
    // The keys are the words of `CreatorReport.reason`.
    reasons: {
      clip: {
        other_game: "It's not this game",
        child: "It could harm a child",
        not_for_kids: "It's not OK for kids",
        hateful: "It's mean or hateful",
        scam: "It's a scam or asks for passwords",
        copied: "It's someone else's clip",
        other: "Something else",
      },
      stream: {
        other_game: "It's not this game",
        child: "It could harm a child",
        not_for_kids: "It's not OK for kids",
        hateful: "It's mean or hateful",
        scam: "It's a scam or asks for passwords",
        copied: "It's someone else's stream",
        other: "Something else",
      },
    },
    // Their first report was answered, and they say a second time that it could harm a child.
    told: "You already told us this could harm a child. We're looking at it.",
    secret: "We never tell them it was you.",
    there: (place: string) => `Report it on ${place} too`,
    thereLine: (place: string) => `Only ${place} can end a stream.`,
  },

  // On a game's page. `both`, `clips` and `streams` are as on the tile above.
  game: {
    title: { both: "Fan clips and streams", clips: "Fan clips", streams: "Live streams" },
    none: "No fan clips yet",
    first: "Post the first one.",
    noStreams: "Nobody is live right now.",
    post: "Post a fan clip",
    mine: {
      both: "Fan clips and streams are on for your game.",
      clips: "Fan clips are on for your game.",
      streams: "Live streams are on for your game.",
    },
    mineOff: {
      both: "Fan clips and streams are off for your game.",
      clips: "Fan clips are off for your game.",
      streams: "Live streams are off for your game.",
    },
    change: "Change",
  },

  // On someone's page. `own` is what they read on their own.
  profile: {
    clips: "Fan clips",
    streams: "Streams",
    noClips: "No fan clips yet",
    noClipsLine: "Fan clips show up here.",
    live: (place: string) => `Live on ${place}`,
    playing: (game: string) => `Playing ${game}`,
    notLive: "Not live right now",
    opens: (place: string) => `Opens ${place}`,
    own: {
      row: "Creator studio",
      rowLine: "Your fan clips",
      none: "No streams linked yet",
      noneLine: "Link Twitch or Kick to show them here.",
      link: "Link Twitch or Kick",
      change: "Link or unlink",
      line: "Streams of Ruken games show in the feed while they're live.",
    },
    mute: "Hide their fan clips and streams from your feed.",
    muted: "Their fan clips and streams won't show in your feed.",
  },

  // The card on a game's page in Studio. One switch does both, and while only one is open its words speak of nothing else.
  maker: {
    title: "In the feed",
    music: "Turn this off if your game's music can't be shared.",
    up: (n: number) => (n === 0 ? "None yet." : n === 1 ? "1 clip is up." : `${n} clips are up.`),
    away: (game: string) => `Hidden while ${game} is off Ruken.`,
    off: "Turn them off",
    stay: "Keep them on",
    failed: "It didn't save. " + connection,
    both: {
      title: "Fan clips and streams",
      on: (game: string) => `Members can post clips of ${game} and stream it. Our AI checks each clip first.`,
      isOff: "Off. Fan clips are hidden and streams don't show. Turn it on and they show again.",
      ask: "Turn fan clips and streams off?",
      hidden: (n: number) =>
        `Off. The ${n === 1 ? "clip is" : n + " clips are"} hidden and streams don't show. Turn it on and they show again.`,
      line: (game: string) =>
        `Nobody can post new clips of ${game}, the ones already up are hidden, and streams of it stop showing. Turn it back on any time and they show again.`,
    },
    clips: {
      title: "Fan clips",
      on: (game: string) => `Members can post clips of ${game}. Our AI checks each one first.`,
      isOff: "Off. Fan clips are hidden. Turn it on and they show again.",
      ask: "Turn fan clips off?",
      line: (game: string) =>
        `Nobody can post new clips of ${game}, and the ones already up are hidden. Turn it back on any time and they show again.`,
    },
    streams: {
      title: "Live streams",
      on: (game: string) => `Members can stream ${game} on Twitch or Kick, and it shows on Ruken.`,
      isOff: "Off. Streams don't show. Turn it on and they show again.",
      ask: "Turn live streams off?",
      line: (game: string) => `Streams of ${game} stop showing on Ruken. Turn it back on any time and they show again.`,
    },
    // To every maker with a game, before anybody can post.
    told: {
      title: "Fan clips are coming to your games",
      line: "Members will be able to post short clips of your games. It's on for each game, and you can turn it off on the game's page in Studio.",
    },
  },

  // A row in the inbox. The keys are the words of `CreatorNotice.kind`. The reason under one that was sent back or taken down is `why`, and under one that failed it is `broke`.
  // `streams_stopped` never says why. There is no row for a clip that is hidden, or shows again: its page says so, in `clip.hidden`.
  notice: {
    shown: "Your fan clip is in the feed.",
    sent_back: "We couldn't put your fan clip in the feed.",
    failed: "We couldn't use your fan clip.",
    taken_down: "Your fan clip came down.",
    streams_stopped: "Your streams don't show on Ruken right now.",
    streams_on: "Your streams show on Ruken again.",
    of: (game: string) => `Your clip of ${game}`,
  },
};
