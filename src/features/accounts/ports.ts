export type RunInBackground = (task: () => Promise<void>) => void;

export interface Viewer {
  userId: string;
  sessionId: string;
  name: string;
  handle: string | null;
  ageBand: "under16" | "under18" | "adult";
  ageVerified: boolean;
  isMember: boolean;
  isStaff: boolean;
}

export interface WaitingSession {
  userId: string;
  sessionId: string;
  purgeAfter: Date;
}
