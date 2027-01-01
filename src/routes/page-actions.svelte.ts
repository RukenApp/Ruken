import { startCommand } from "../lib/machines/command.ts";
import { rememberPress, takePress } from "../lib/sign-in-press.ts";

type Phase = "rest" | "saving";
type By = { name: string; photo: string | null } | null;
type Notice = {
  message: string;
  kind: "failed" | "undo" | "plain";
  onundo?: () => void;
  onretry?: () => void;
  by?: By;
};
type Request = (id: string, on: boolean) => Promise<Response>;

export function pageCommands(
  address: string,
  signedIn: boolean,
  failed: string,
  /** The studio they press as. */ by?: By,
) {
  let notice = $state<Notice>();
  let ask = $state<string>();
  const controls: Record<string, { resume: () => void; leave: () => void }> = {};

  function toggle(kind: string, initial: boolean, request: Request, off: string, added?: string) {
    let on = $state(initial);
    let phase = $state<Phase>("rest");
    let task: ReturnType<typeof startCommand> | undefined;
    function tap() {
      if (!signedIn) {
        ask = kind;
        return;
      }
      if (phase === "saving") return;
      notice = undefined;
      if (task?.machine.state === "failed") {
        task.retry();
        return;
      }
      const next = !on;
      const command = startCommand(async id => {
        const response = await request(id, next);
        return response.ok && (await response.json()).on === next;
      });
      task = command;
      command.machine.subscribe(state => {
        if (state === "queued" || state === "sending") phase = "saving";
        if (state === "failed") {
          phase = "rest";
          notice = { message: failed, kind: "failed", onretry: tap };
        }
        if (state === "done") {
          on = next;
          phase = "rest";
          if (!on) notice = { message: off, kind: "undo", onundo: tap };
          else if (added) notice = { message: added, kind: "plain", by };
        }
      });
      command.tap();
    }
    controls[kind] = {
      resume: () => {
        if (!on) tap();
      },
      leave: () => task?.leave(),
    };
    return {
      get on() {
        return on;
      },
      get phase() {
        return phase;
      },
      tap,
    };
  }

  return {
    toggle,
    get notice() {
      return notice;
    },
    get asking() {
      return !!ask;
    },
    cancel() {
      ask = undefined;
    },
    account(path: string) {
      if (ask) rememberPress(address, ask, address);
      return path + "?next=" + encodeURIComponent(address);
    },
    resume() {
      const press = takePress();
      // They came back without signing in, so this press is over and never comes true later by itself.
      if (!signedIn) return;
      if (press?.address === address && press.game === address) controls[press.kind]?.resume();
      else if (press) rememberPress(press.game, press.kind, press.address);
    },
    leave() {
      for (const control of Object.values(controls)) control.leave();
    },
  };
}
