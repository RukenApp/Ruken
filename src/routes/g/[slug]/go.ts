/** Opens a local address. The game page has its own, which waits for its history to be written. */
export type Go = (path: string, options?: { state?: App.PageState }) => Promise<void>;
