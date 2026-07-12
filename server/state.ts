import { db } from "./db.js";
import { tokenMatches } from "./auth.js";
import type { RoomState } from "../shared/types.js";

export async function getRoomState(code: string, hostToken?: string, judgeToken?: string): Promise<RoomState | null> {
  const room = await db.room.findUnique({
    where: { code: code.toUpperCase() },
    include: {
      entries: { orderBy: { sequence: "asc" }, include: { rounds: { orderBy: { attempt: "desc" }, take: 1 } } },
      judges: { orderBy: { createdAt: "asc" } }
    }
  });
  if (!room) return null;

  const isHost = tokenMatches(hostToken, room.hostTokenHash);
  const me = !isHost && judgeToken
    ? room.judges.find((judge) => tokenMatches(judgeToken, judge.tokenHash))
    : undefined;
  const role = isHost ? "host" : me ? "judge" : "public";
  const currentRound = room.currentRoundId ? await db.round.findUnique({
    where: { id: room.currentRoundId },
    include: {
      entry: true,
      judges: true,
      scores: true
    }
  }) : null;

  const judgeViews = room.judges.map((judge) => {
    const roundJudge = currentRound?.judges.find((item) => item.judgeId === judge.id);
    const score = currentRound?.scores.find((item) => item.judgeId === judge.id);
    return {
      id: judge.id,
      name: judge.name,
      active: judge.active,
      online: Date.now() - judge.lastSeen.getTime() < 45_000,
      included: Boolean(roundJudge && !roundJudge.excluded),
      submitted: Boolean(score),
      ...(isHost && score ? { score: score.value } : {})
    };
  });

  return {
    code: room.code,
    name: room.name,
    durationSeconds: room.durationSeconds,
    seatsLocked: room.seatsLocked,
    autoAdvance: room.autoAdvance,
    role,
    entries: room.entries.map((entry) => ({
      id: entry.id,
      sequence: entry.sequence,
      name: entry.name,
      ...(isHost ? { preScore: entry.preScore } : {}),
      status: entry.status,
      finalScore: entry.rounds[0]?.finalScore ?? null
    })),
    judges: judgeViews,
    current: currentRound ? {
      roundId: currentRound.id,
      entryId: currentRound.entryId,
      sequence: currentRound.entry.sequence,
      name: currentRound.entry.name,
      phase: currentRound.phase,
      phaseEndsAt: currentRound.phaseEndsAt?.toISOString() ?? null,
      remainingMs: currentRound.remainingMs,
      finalScore: currentRound.finalScore,
      ...(isHost ? { highRemoved: currentRound.highRemoved, lowRemoved: currentRound.lowRemoved } : {})
    } : null,
    ...(me ? {
      myJudgeId: me.id,
      myScore: currentRound?.scores.find((score) => score.judgeId === me.id)?.value ?? null
    } : {})
  };
}
