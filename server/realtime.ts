import type { Server } from "socket.io";

let io: Server | undefined;

export const setIo = (server: Server) => { io = server; };
export const notifyRoom = (code: string) => io?.to(code).emit("room:changed", { at: Date.now() });
