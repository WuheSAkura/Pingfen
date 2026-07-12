import "dotenv/config";
import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { Server } from "socket.io";
import { roomsRouter } from "./routes/rooms.js";
import { judgesRouter } from "./routes/judges.js";
import { roundsRouter } from "./routes/rounds.js";
import { setIo } from "./realtime.js";
import { db } from "./db.js";

const app = express();
const server = createServer(app);
const io = new Server(server, { cors: { origin: true, credentials: true } });
setIo(io);

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use("/api/rooms", roomsRouter);
app.use("/api/rooms", judgesRouter);
app.use("/api/rooms", roundsRouter);

app.get("/api/health", (_req, res) => res.json({ ok: true }));

io.on("connection", (socket) => {
  socket.on("room:join", (code: unknown) => {
    if (typeof code === "string" && /^[A-Z0-9]{6}$/i.test(code)) socket.join(code.toUpperCase());
  });
});

const dirname = path.dirname(fileURLToPath(import.meta.url));
const staticDir = path.resolve(dirname, "../dist");
app.use(express.static(staticDir));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api") || req.path.startsWith("/socket.io")) return next();
  res.sendFile(path.join(staticDir, "index.html"));
});

app.use((error: Error & { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(error.status ?? 400).json({ message: error.message || "服务器处理失败" });
});

const port = Number(process.env.PORT ?? 3000);
server.listen(port, () => console.log(`评分系统已监听端口 ${port}`));

const shutdown = async () => {
  await db.$disconnect();
  server.close(() => process.exit(0));
};
process.on("SIGTERM", () => void shutdown());
process.on("SIGINT", () => void shutdown());
