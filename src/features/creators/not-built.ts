/**
 * Stands for a function that its unit hasn't built yet, so everything that uses it can be written and type-checked now. Nothing calls one:
 * each is behind a gate that is shut. The last unit of Slice 10a fails while this file is still there.
 */
export const notBuilt = (): never => { throw new Error("Not built yet"); };
