import { Router } from "express";
import { db } from "../db.js";
import { hashToken, newToken } from "../auth.js";
import { wrap, requireJudge } from "../http.js";
import { notifyRoom } from "../realtime.js";
import { submitScore } from "../round-state.js";
import { validScore } from "../scoring.js";

export const judgesRouter = Router();

judgesRouter.post("/:code/join", wrap(async (req, res) => {
  const room = await db.room.findUnique({ where: { code: req.params.code.toUpperCase() } });
  if (!room) return void res.status(404).json({ message: "房间不存在" });
  if (room.seatsLocked) return void res.status(409).json({ message: "主持人已锁定评委席" });
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  if (!name || name.length > 20) throw new Error("评委名称应为 1～20 个字");
  const duplicate = await db.judge.findFirst({ where: { roomId: room.id, name, active: true } });
  if (duplicate) return void res.status(409).json({ message: "该评委名称已被使用" });
  const token = newToken();
  const judge = await db.judge.create({ data: { roomId: room.id, name, tokenHash: hashToken(token) } });
  await db.auditLog.create({ data: { roomId: room.id, action: "JUDGE_JOIN", detail: name } });
  notifyRoom(room.code);
  res.status(201).json({ judgeId: judge.id, judgeToken: token });
}));

judgesRouter.post("/:code/score", wrap(async (req, res) => {
  const { room, judge } = await requireJudge(req);
  if (!validScore(req.body.value)) throw new Error("分数应为 0～100，最多一位小数");
  await submitScore(room.code, judge.id, req.body.value);
  res.json({ ok: true });
}));

judgesRouter.post("/:code/heartbeat", wrap(async (req, res) => {
  await requireJudge(req);
  res.json({ ok: true });
}));
