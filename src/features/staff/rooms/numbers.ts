import { systemClock, type Clock } from "../../../lib/clock.ts";
import { rukenTotals } from "../repository.ts";
import type { NumbersView } from "./numbers.browser.ts";

/** The Owner's Numbers, as they are now. */
export const numbersRoom = (clock: Clock = systemClock): Promise<NumbersView> => rukenTotals(new Date(clock.epochMs()));
