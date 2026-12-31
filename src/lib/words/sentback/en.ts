// What a maker reads about something that was sent back, by the first part or kind each reason is for and its code. What
// staff choose from is in src/features/checks/library/, in the same order. `name` is the game's.
export const words = {
  game: {
    name: {
      rude: "We can't show this name on Ruken. It's rude. Pick another.",
      not_this_game: "This name belongs to a different game. Pick your own.",
    },
    one_line: {
      rude: "We can't show this line on Ruken. It's rude. Write another.",
      not_this_game: (name: string) => `This line isn't about your game. Say what ${name} is.`,
    },
    files: {
      wont_start: "Your game didn't start for us. Fix it on GitHub, then send it again.",
      breaks: "Your game stopped working while we played. Fix it on GitHub, then send it again.",
      past_limit: "Your game has too much in it for Ruken. Take some files out on GitHub, then send it again.",
      pornography: "Ruken doesn't take pornography.",
      gambling: "Gambling isn't allowed on Ruken.",
      ads: "Games on Ruken can't have ads. Take them out on GitHub, then send it again.",
      not_good_enough: (name: string) => `${name} works, but it isn't good enough for Ruken yet. Change this first:`,
      someone_elses: (name: string) => `${name} uses someone else's work. Take it out, or get permission. We saw:`,
    },
    plays_on: {
      needs_keyboard: (name: string) =>
        `${name} needs a keyboard. Add touch controls, or take touch off what it plays with.`,
    },
    upright_video: {
      sideways: "It's sideways. Turn it the right way up.",
      not_this_game: (name: string) => `It shows a different game. Add a video of ${name}.`,
      too_dark: "It's too dark to see. Record it again, brighter.",
    },
    age_rating: {
      wrong_age: (name: string) => `We think ${name} is for older players. Choose again.`,
    },
    other_websites: {
      not_listed: "Your game uses a website that isn't on your list. Add it.",
    },
    about: {
      rude: "We can't show this on Ruken. It's rude. Write it again.",
      not_this_game: (name: string) => `What you wrote isn't about your game. Say what ${name} is.`,
      ads: (name: string) => `Take the links and ads out of what you wrote about ${name}.`,
    },
    kind: {
      wrong_kind: (name: string) => `${name} doesn't look like that kind of game to us. Pick the one that fits best.`,
      wrong_tags: (name: string) => `Some of what you picked doesn't fit ${name}. Pick only what does.`,
    },
    facts: {
      languages: (name: string) => `We couldn't find every language you picked in ${name}. Pick only the ones it's in.`,
      players: (name: string) => `${name} doesn't play the way you said. Pick how it really plays.`,
      flashing_lights: (name: string) => `${name} has flashing lights. Say so, so players know.`,
      wrong_facts: (name: string) => `Something you picked isn't true of ${name}. Pick only what is.`,
    },
    pictures: {
      not_this_game: (name: string) =>
        `Your pictures need to show ${name} being played. Add pictures of the game itself.`,
      not_allowed: "Something in your pictures isn't allowed on Ruken. Take it out and add another.",
    },
    release: {
      wrong_day: (name: string) => `Choose the day ${name} comes out.`,
    },
    updates: {
      not_this_game: (name: string) => `Write about what's new in ${name}.`,
    },
    page_look: {
      not_allowed: "We can't show this banner on Ruken. Pick another.",
    },
  },
  listing: {
    extra: {
      rude: "We can't show this on Ruken. It's rude. Change it.",
      not_this_game: (name: string) => `This isn't about ${name}. Say what it is in your game.`,
      stays_locked: "We tried it and it stayed locked. Fix your game, then send it again.",
      never_locked: "Players can use this without buying it. Lock it in your game, then send it again.",
      not_as_said: "What players get isn't what you wrote. Change the words or your game.",
      wrong_picture: "The picture doesn't show what players get. Pick another.",
    },
    achievement: {
      never_comes: "We did it and your game didn't tell us. Check the code in your game, then send it again.",
      cant_be_earned: "We couldn't earn this one. Make sure players can, then send it again.",
      not_how: "Your words don't say how to earn it. Say what a player has to do.",
    },
    language: {
      says_other: "Some of it doesn't say the same as your English. Read each line again and fix it.",
      hard_to_read: "Some of it is hard to read. Ask someone who speaks it to read it with you, then send it again.",
      other_language: "Some of it is in another language. Write every line in the one you added.",
    },
    edition: {
      wont_play: "We couldn't play this version. Fix its files, then send it again.",
      other_game: (name: string) =>
        `This isn't ${name}. A version is the same game made another way. Add another game on its own.`,
      wrong_age: "This version has things in it that you didn't tell us about. Answer what's in it again.",
    },
  },
};
