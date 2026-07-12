import { useCallback, useEffect, useState } from "react";
import type { RoomState } from "../shared/types";
import { api } from "./api";
import { socket } from "./socket";

export function useRoom(code: string, token?: string, role?: "host" | "judge") {
  const [state, setState] = useState<RoomState | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try { setState(await api.state(code, token, role)); setError(""); }
    catch (err) { setError(err instanceof Error ? err.message : "加载失败"); }
  }, [code, token, role]);

  useEffect(() => {
    void load();
    socket.connect();
    socket.emit("room:join", code);
    socket.on("room:changed", load);
    return () => { socket.off("room:changed", load); socket.disconnect(); };
  }, [code, load]);

  useEffect(() => {
    if (role !== "judge" || !token) return;
    const timer = window.setInterval(() => void fetch(`/api/rooms/${code}/heartbeat`, { method: "POST", headers: { "x-judge-token": token } }), 20_000);
    return () => window.clearInterval(timer);
  }, [code, role, token]);

  return { state, error, reload: load };
}
