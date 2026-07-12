import { Router } from "express";
import { db } from "../db.js";
import { wrap, requireHost } from "../http.js";
import {
  excludeJudge, openEntry, pauseRound, resetTimer, resumeRound,
  skipCurrent, startCountdown, tryFinalize
} from "../round-state.js";

export const roundsRouter = Router();

roundsRouter.post("/:code/action", wrap(async (req, res) => {
  const room = await requireHost(req);
  const action = req.body.action;
  switch (action) {
    case "open":
      if (typeof req.body.entryId !== "string") throw new Error("缺少作品编号");
      await openEntry(room.code, req.body.entryId);
      break;
    case "countdown": await startCountdown(room.code); break;
    case "pause": await pauseRound(room.code); break;
    case "resume": await resumeRound(room.code); break;
    case "reset": await resetTimer(room.code); break;
    case "skip": await skipCurrent(room.code); break;
    case "exclude-judge":
      if (typeof req.body.judgeId !== "string") throw new Error("缺少评委编号");
      await excludeJudge(room.code, req.body.judgeId);
      break;
    case "finish":
      if (!room.currentRoundId) throw new Error("当前没有评审作品");
      await tryFinalize(room.code, room.currentRoundId, true);
      break;
    default: throw new Error("未知操作");
  }
  res.json({ ok: true });
}));
