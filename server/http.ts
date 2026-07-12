import type { NextFunction, Request, RequestHandler, Response } from "express";
import { db } from "./db.js";
import { tokenMatches } from "./auth.js";

export const wrap = (handler: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req, res, next: NextFunction) => { void handler(req, res).catch(next); };

export async function requireHost(req: Request) {
  const room = await db.room.findUnique({ where: { code: req.params.code.toUpperCase() } });
  if (!room) throw Object.assign(new Error("房间不存在"), { status: 404 });
  if (!tokenMatches(req.header("x-host-token"), room.hostTokenHash)) {
    throw Object.assign(new Error("主持人身份无效"), { status: 401 });
  }
  return room;
}

export async function requireJudge(req: Request) {
  const room = await db.room.findUnique({ where: { code: req.params.code.toUpperCase() } });
  if (!room) throw Object.assign(new Error("房间不存在"), { status: 404 });
  const judges = await db.judge.findMany({ where: { roomId: room.id, active: true } });
  const judge = judges.find((item) => tokenMatches(req.header("x-judge-token"), item.tokenHash));
  if (!judge) throw Object.assign(new Error("评委身份无效，请重新进入评委席"), { status: 401 });
  await db.judge.update({ where: { id: judge.id }, data: { lastSeen: new Date() } });
  return { room, judge };
}
