export type RoundPhase = "READY" | "COUNTDOWN" | "TIMER" | "PAUSED" | "SCORING" | "RESULT" | "COMPLETED";

export interface EntryView {
  id: string;
  sequence: number;
  name: string;
  preScore?: number;
  status: "PENDING" | "ACTIVE" | "COMPLETED" | "SKIPPED";
  finalScore: number | null;
}

export interface JudgeView {
  id: string;
  name: string;
  active: boolean;
  online: boolean;
  included: boolean;
  submitted: boolean;
  score?: number;
}

export interface RoomState {
  code: string;
  name: string;
  durationSeconds: number;
  seatsLocked: boolean;
  autoAdvance: boolean;
  role: "public" | "judge" | "host";
  entries: EntryView[];
  judges: JudgeView[];
  current: null | {
    roundId: string;
    entryId: string;
    sequence: number;
    name: string;
    phase: RoundPhase;
    phaseEndsAt: string | null;
    remainingMs: number | null;
    finalScore: number | null;
    highRemoved?: number | null;
    lowRemoved?: number | null;
  };
  myJudgeId?: string;
  myScore?: number | null;
}
