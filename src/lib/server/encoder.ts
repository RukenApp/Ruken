export interface ClipEncoder {
  /** Makes the sizes a clip plays in. With `look`, what our AI looks at is kept beside them too. */
  stream(clipKey: string, look?: boolean): Promise<void>;
  /** Puts a fan clip on the one line behind makers' clips. */
  line(clipKey: string): Promise<void>;
}
