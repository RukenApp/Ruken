export interface Friend {
  handle: string;
  name: string;
  photoKey: string | null;
}

export interface Send {
  game: string;
  to: string[];
}
