import type { Clock } from "../../lib/clock.ts";

export const MAKER_AGREEMENT_VERSION = "4";
export interface AgreementStore {
  agreed(userId: string, version: string): Promise<boolean>;
  record(userId: string, version: string, acceptedAt: Date): Promise<void>;
}

export const hasAgreed = (store: Pick<AgreementStore, "agreed">, userId: string) =>
  store.agreed(userId, MAKER_AGREEMENT_VERSION);
export const recordAgreement = (store: AgreementStore, clock: Clock, userId: string) =>
  store.record(userId, MAKER_AGREEMENT_VERSION, new Date(clock.epochMs()));
