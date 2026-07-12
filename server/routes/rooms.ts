import { Router } from "express";
import ExcelJS from "exceljs";
import { db } from "../db.js";
import { hashToken, newToken, roomCode, tokenMatches } from "../auth.js";
import { wrap, requireHost } from "../http.js";
import { getRoomState } from "../state.js";
import { notifyRoom } from "../realtime.js";

export const roomsRouter = Router();

roomsRouter.post("/", wrap(async (req, res) => {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const durationSeconds = Number(req.body.durationSeconds ?? 60);
  const entries = Array.isArray(req.body.entries) ? req.body.entries : [];
  if (!name || name.length > 80) throw new Error("请输入不超过 80 个字的房间名称");
  if (!Number.isInteger(durationSeconds) || durationSeconds < 10 || durationSeconds > 600) throw new Error("计时时长应为 10～600 秒");
  if (!entries.length || entries.length > 500) throw new Error("请添加 1～500 个作品");
  const normalized = entries.map((entry: unknown, index: number) => {
    const item = entry as { name?: unknown; preScore?: unknown };
    const entryName = typeof item.name === "string" ? item.name.trim() : "";
    const preScore = Number(item.preScore);
    if (!entryName || entryName.length > 100) throw new Error(`第 ${index + 1} 个作品名称无效`);
    if (!Number.isFinite(preScore) || preScore < 0 || preScore > 100 || Math.abs(preScore * 10 - Math.round(preScore * 10)) >= 1e-8) {
      throw new Error(`第 ${index + 1} 个作品预评分应为 0～100，最多一位小数`);
    }
    return { sequence: index + 1, name: entryName, preScore };
  });
  const hostToken = newToken();
  let code = roomCode();
  while (await db.room.findUnique({ where: { code } })) code = roomCode();
  await db.room.create({
    data: { code, name, durationSeconds, hostTokenHash: hashToken(hostToken), entries: { create: normalized } }
  });
  res.status(201).json({ code, hostToken });
}));

roomsRouter.get("/:code/state", wrap(async (req, res) => {
  const state = await getRoomState(req.params.code, req.header("x-host-token"), req.header("x-judge-token"));
  if (!state) return void res.status(404).json({ message: "房间不存在" });
  res.json(state);
}));

roomsRouter.patch("/:code/settings", wrap(async (req, res) => {
  const room = await requireHost(req);
  const data: { seatsLocked?: boolean; autoAdvance?: boolean } = {};
  if (typeof req.body.seatsLocked === "boolean") data.seatsLocked = req.body.seatsLocked;
  if (typeof req.body.autoAdvance === "boolean") data.autoAdvance = req.body.autoAdvance;
  await db.room.update({ where: { id: room.id }, data });
  await db.auditLog.create({ data: { roomId: room.id, action: "UPDATE_SETTINGS", detail: JSON.stringify(data) } });
  notifyRoom(room.code);
  res.json({ ok: true });
}));

roomsRouter.get("/:code/export", wrap(async (req, res) => {
  const room = await requireHost(req);
  const entries = await db.entry.findMany({
    where: { roomId: room.id }, orderBy: { sequence: "asc" },
    include: { rounds: { orderBy: { attempt: "desc" }, include: { scores: { include: { judge: true } }, judges: true } } }
  });
  const judges = await db.judge.findMany({ where: { roomId: room.id }, orderBy: { createdAt: "asc" } });
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "快闪评分系统";
  const summary = workbook.addWorksheet("评分汇总");
  summary.addRow(["序号", "作品", "预评分", ...judges.map((judge) => judge.name), "去除最高分", "去除最低分", "最终得分", "状态"]);
  entries.forEach((entry) => {
    const round = entry.rounds.find((item) => item.finalScore !== null) ?? entry.rounds[0];
    const scoreMap = new Map(round?.scores.map((score) => [score.judgeId, score.value]));
    const excluded = new Set(round?.judges.filter((item) => item.excluded).map((item) => item.judgeId));
    summary.addRow([
      entry.sequence, entry.name, entry.preScore,
      ...judges.map((judge) => excluded.has(judge.id) ? "缺席/排除" : scoreMap.get(judge.id) ?? ""),
      round?.highRemoved ?? "", round?.lowRemoved ?? "", round?.finalScore ?? "", entry.status
    ]);
  });
  summary.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  summary.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF172033" } };
  summary.views = [{ state: "frozen", ySplit: 1 }];
  summary.columns.forEach((column) => { column.width = 16; });

  const history = workbook.addWorksheet("操作记录");
  history.addRow(["时间", "操作", "详情"]);
  const logs = await db.auditLog.findMany({ where: { roomId: room.id }, orderBy: { createdAt: "asc" } });
  logs.forEach((item) => history.addRow([item.createdAt.toLocaleString("zh-CN"), item.action, item.detail ?? ""]));
  history.getRow(1).font = { bold: true };
  history.columns = [{ width: 24 }, { width: 24 }, { width: 60 }];

  const buffer = await workbook.xlsx.writeBuffer();
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(`${room.name}-评分结果.xlsx`)}`);
  res.send(Buffer.from(buffer));
}));
