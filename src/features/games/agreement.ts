import type { Clock } from "../../lib/clock.ts";

/** The words are `studio.points` in src/lib/words/maker/. A new number asks every maker again before they next send a game. */
export const MAKER_AGREEMENT_VERSION = "5";
export interface AgreementStore {
  agreed(userId: string, version: string): Promise<boolean>;
  record(userId: string, version: string, acceptedAt: Date): Promise<void>;
}

export const hasAgreed = (store: Pick<AgreementStore, "agreed">, userId: string) =>
  store.agreed(userId, MAKER_AGREEMENT_VERSION);
export const recordAgreement = (store: AgreementStore, clock: Clock, userId: string) =>
  store.record(userId, MAKER_AGREEMENT_VERSION, new Date(clock.epochMs()));

/** Whether a maker still has to say a game is theirs: before it first goes to a person, and never for one that is up. */
export const asksMine = (game: { state: string; mineAt: Date | null }) =>
  !game.mineAt && ["draft", "sent_back"].includes(game.state);
