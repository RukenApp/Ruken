import { writable } from "svelte/store";

/** V1 keeps the speaker in memory across feed tabs and client navigation. */
export function createSound() {
  let on = false;
  let dismissed = false;
  let started = false;
  const state = writable({ muted: true, cue: false });
  function publish() {
    state.set({ muted: !on, cue: started && !dismissed && !on });
  }
  function keepSound(wanted: boolean) {
    on = wanted;
    if (on) dismissed = true;
    publish();
  }
  return {
    subscribe: state.subscribe,
    soundWanted: () => on,
    keepSound,
    tap(active: Pick<HTMLVideoElement, "muted">) {
      active.muted = on;
      keepSound(!active.muted);
    },
    playing() {
      started = true;
      publish();
    },
    leave() {
      dismissed = true;
      publish();
    },
  };
}

export const sound = createSound();
export const { soundWanted, keepSound } = sound;
