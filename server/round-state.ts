import { db } from "./db.js";
import { calculateScore } from "./scoring.js";
import { notifyRoom } from "./realtime.js";

const timers = new Map<string, NodeJS.Timeout>();

async function roomByCode(code: string) {
  return db.room.findUnique({ where: { code: code.toUpperCase() } });
}

function clearRoundTimer(roundId: string) {
  const timer = timers.get(roundId);
  if (timer) clearTimeout(timer);
  timers.delete(roundId);
}

async function current(code: string) {
  const room = await roomByCode(code);
  if (!room?.currentRoundId) throw new Error("当前没有评审作品");
  const round = await db.round.findUnique({ where: { id: room.currentRoundId }, include: { entry: true } });
  if (!round) throw new Error("当前轮次不存在");
  return { room, round };
}

async function log(roomId: string, action: string, detail?: string) {
  await db.auditLog.create({ data: { roomId, action, detail } });
}

export async function openEntry(code: string, entryId: string) {
  const room = await roomByCode(code);
  if (!room) throw new Error("房间不存在");
  const entry = await db.entry.findFirst({ where: { id: entryId, roomId: room.id }, include: { rounds: true } });
  if (!entry) throw new Error("作品不存在");

  if (room.currentRoundId) {
    const old = await db.round.findUnique({ where: { id: room.currentRoundId } });
    if (old) clearRoundTimer(old.id);
    if (old && !["COMPLETED", "RESULT"].includes(old.phase)) {
      await db.entry.update({ where: { id: old.entryId }, data: { status: "SKIPPED" } });
      await db.round.update({ where: { id: old.id }, data: { phase: "COMPLETED", completedAt: new Date(), phaseEndsAt: null } });
    }
  }

  const judges = await db.judge.findMany({ where: { roomId: room.id, active: true } });
  const attempt = Math.max(0, ...entry.rounds.map((round) => round.attempt)) + 1;
  const round = await db.$transaction(async (tx) => {
    const created = await tx.round.create({
      data: {
        roomId: room.id,
        entryId,
        attempt,
        phase: "READY",
        remainingMs: room.durationSeconds * 1000,
        judges: { create: judges.map((judge) => ({ judgeId: judge.id })) }
      }
    });
    await tx.entry.update({ where: { id: entryId }, data: { status: "ACTIVE" } });
    await tx.room.update({ where: { id: room.id }, data: { currentRoundId: created.id } });
    return created;
  });
  await log(room.id, "OPEN_ENTRY", `序号 ${entry.sequence}，第 ${attempt} 次评审`);
  notifyRoom(room.code);
  return round;
}

export async function startCountdown(code: string) {
  const { room, round } = await current(code);
  clearRoundTimer(round.id);
  const phaseEndsAt = new Date(Date.now() + 3000);
  await db.round.update({ where: { id: round.id }, data: { phase: "COUNTDOWN", phaseEndsAt } });
  timers.set(round.id, setTimeout(() => void beginTimer(room.code, round.id), 3000));
  await log(room.id, "START_COUNTDOWN", `序号 ${round.entry.sequence}`);
  notifyRoom(room.code);
}

async function beginTimer(code: string, roundId: string) {
  const round = await db.round.findUnique({ where: { id: roundId }, include: { room: true } });
  if (!round || round.room.currentRoundId !== roundId || round.phase !== "COUNTDOWN") return;
  const duration = round.remainingMs ?? round.room.durationSeconds * 1000;
  const phaseEndsAt = new Date(Date.now() + duration);
  await db.round.update({ where: { id: roundId }, data: { phase: "TIMER", phaseEndsAt, remainingMs: duration } });
  timers.set(roundId, setTimeout(() => void timerFinished(code, roundId), duration));
  notifyRoom(code);
}

async function timerFinished(code: string, roundId: string) {
  const round = await db.round.findUnique({ where: { id: roundId } });
  if (!round || round.phase !== "TIMER") return;
  await db.round.update({ where: { id: roundId }, data: { phase: "SCORING", phaseEndsAt: null, remainingMs: 0 } });
  timers.delete(roundId);
  notifyRoom(code);
}

export async function pauseRound(code: string) {
  const { room, round } = await current(code);
  if (round.phase !== "TIMER" && round.phase !== "COUNTDOWN") throw new Error("当前状态不能暂停");
  const remainingMs = Math.max(0, (round.phaseEndsAt?.getTime() ?? Date.now()) - Date.now());
  clearRoundTimer(round.id);
  await db.round.update({ where: { id: round.id }, data: { phase: "PAUSED", remainingMs, phaseEndsAt: null } });
  await log(room.id, "PAUSE", `序号 ${round.entry.sequence}`);
  notifyRoom(room.code);
}

export async function resumeRound(code: string) {
  const { room, round } = await current(code);
  if (round.phase !== "PAUSED") throw new Error("当前轮次未暂停");
  const duration = round.remainingMs ?? room.durationSeconds * 1000;
  const phaseEndsAt = new Date(Date.now() + duration);
  await db.round.update({ where: { id: round.id }, data: { phase: "TIMER", phaseEndsAt } });
  timers.set(round.id, setTimeout(() => void timerFinished(room.code, round.id), duration));
  await log(room.id, "RESUME", `序号 ${round.entry.sequence}`);
  notifyRoom(room.code);
}

export async function resetTimer(code: string) {
  const { room, round } = await current(code);
  clearRoundTimer(round.id);
  await db.round.update({ where: { id: round.id }, data: { phase: "READY", remainingMs: room.durationSeconds * 1000, phaseEndsAt: null } });
  await log(room.id, "RESET_TIMER", `序号 ${round.entry.sequence}`);
  notifyRoom(room.code);
}

export async function submitScore(code: string, judgeId: string, value: number) {
  const { room, round } = await current(code);
  if (["RESULT", "COMPLETED"].includes(round.phase)) throw new Error("本轮已经结算，请联系主持人重新打开");
  const membership = await db.roundJudge.findUnique({ where: { roundId_judgeId: { roundId: round.id, judgeId } } });
  if (!membership || membership.excluded) throw new Error("你不在本轮有效评委名单中");
  await db.$transaction([
    db.score.upsert({ where: { roundId_judgeId: { roundId: round.id, judgeId } }, create: { roundId: round.id, judgeId, value }, update: { value } }),
    db.scoreRevision.create({ data: { roundId: round.id, judgeId, value } })
  ]);
  await tryFinalize(room.code, round.id, false);
  notifyRoom(room.code);
}

export async function excludeJudge(code: string, judgeId: string) {
  const { room, round } = await current(code);
  await db.roundJudge.update({ where: { roundId_judgeId: { roundId: round.id, judgeId } }, data: { excluded: true } });
  await log(room.id, "EXCLUDE_JUDGE", judgeId);
  await tryFinalize(room.code, round.id, false);
  notifyRoom(room.code);
}

export async function tryFinalize(code: string, roundId: string, manual: boolean) {
  const round = await db.round.findUnique({
    where: { id: roundId },
    include: { entry: true, room: true, judges: true, scores: true }
  });
  if (!round || ["RESULT", "COMPLETED"].includes(round.phase)) return;
  const included = round.judges.filter((item) => !item.excluded);
  const scoreMap = new Map(round.scores.map((score) => [score.judgeId, score.value]));
  const values = included.flatMap((item) => scoreMap.has(item.judgeId) ? [scoreMap.get(item.judgeId)!] : []);
  if (!manual && (included.length === 0 || values.length !== included.length)) return;
  if (values.length === 0) throw new Error("至少需要一名评委提交分数");

  clearRoundTimer(round.id);
  const result = calculateScore(values, round.entry.preScore);
  const resultUntil = new Date(Date.now() + 3000);
  await db.$transaction([
    db.round.update({ where: { id: round.id }, data: {
      phase: "RESULT", finalScore: result.finalScore, highRemoved: result.highRemoved,
      lowRemoved: result.lowRemoved, resultUntil, phaseEndsAt: resultUntil, completedAt: new Date()
    } }),
    db.entry.update({ where: { id: round.entryId }, data: { status: "COMPLETED" } })
  ]);
  await log(round.roomId, manual ? "MANUAL_FINISH" : "AUTO_FINISH", `序号 ${round.entry.sequence}：${result.finalScore}`);
  timers.set(round.id, setTimeout(() => void afterResult(code, round.id), 3000));
  notifyRoom(code);
}

async function afterResult(code: string, roundId: string) {
  const round = await db.round.findUnique({ where: { id: roundId }, include: { room: true, entry: true } });
  if (!round || round.phase !== "RESULT" || round.room.currentRoundId !== roundId) return;
  await db.round.update({ where: { id: roundId }, data: { phase: "COMPLETED", phaseEndsAt: null } });
  timers.delete(roundId);
  if (round.room.autoAdvance) {
    const next = await db.entry.findFirst({ where: { roomId: round.roomId, sequence: { gt: round.entry.sequence }, status: "PENDING" }, orderBy: { sequence: "asc" } });
    if (next) {
      await openEntry(code, next.id);
      return;
    }
  }
  notifyRoom(code);
}

export async function skipCurrent(code: string) {
  const { room, round } = await current(code);
  clearRoundTimer(round.id);
  await db.$transaction([
    db.round.update({ where: { id: round.id }, data: { phase: "COMPLETED", completedAt: new Date(), phaseEndsAt: null } }),
    db.entry.update({ where: { id: round.entryId }, data: { status: "SKIPPED" } })
  ]);
  await log(room.id, "SKIP", `序号 ${round.entry.sequence}`);
  const next = await db.entry.findFirst({ where: { roomId: room.id, sequence: { gt: round.entry.sequence }, status: "PENDING" }, orderBy: { sequence: "asc" } });
  if (next) await openEntry(code, next.id); else notifyRoom(room.code);
}
