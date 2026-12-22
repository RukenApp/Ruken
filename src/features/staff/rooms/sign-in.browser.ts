export { default as SignIn } from "../SignIn.svelte";

/** Who hears about a lost phone. `self` is the Owner, whose code app nobody else can reset. */
type Ask = "lead" | "owner" | "self";

/** What `/staff/sign-in` opens on. A name with `password` means the person is signed in and types their password again. */
export type Door =
  | { state: "password"; name: string | null }
  | { state: "set-up"; name: string; key: string; link: string }
  | { state: "code" | "locked" | "lost-sent"; name: string; ask: Ask; asked: boolean }
  | { state: "out" }
  | { state: "paused" };

/** Why a press at the door was refused. */
export type DoorProblem = "badphone" | "wrongpw" | "many" | "failed" | "wrong" | "changed" | "locked" | "refused";
