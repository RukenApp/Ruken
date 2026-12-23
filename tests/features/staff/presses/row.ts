/**
 * One staff press: a mutating handler under `/api/staff`, or a form action under `/staff`.
 * `press` is the method and the route's id. A form action adds `?/` and its name.
 * `lines` are the actions its record lines carry, each with the power it needs (staff spec, sections 2.4 and 7.8).
 * A press writes one of them, and a refused press writes none.
 * `byKind` marks one whose power depends on what it is about. Its route lets every job in, and the press checks the power.
 */
export type PressRow = { press: string; lines: Record<string, string>; byKind?: true };
