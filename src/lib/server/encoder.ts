export interface ClipEncoder {
  stream(clipKey: string): Promise<void>;
}
