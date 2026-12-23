/** What a page sends when a game reports an achievement. The game and the person are not in it: the session's row has them. */
export interface Report { session: string; token: string; code: string }

/** An achievement somebody just earned. `percent` is null while the game is too new for numbers. */
export interface Earned { title: string; percent: number | null }
