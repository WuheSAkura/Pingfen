import type { RoomState } from "../shared/types";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers }
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({ message: "请求失败" }));
    throw new Error(data.message ?? "请求失败");
  }
  return response.json() as Promise<T>;
}

export const api = {
  createRoom: (body: unknown) => request<{ code: string; hostToken: string }>("/api/rooms", { method: "POST", body: JSON.stringify(body) }),
  state: (code: string, token?: string, role?: "host" | "judge") => request<RoomState>(`/api/rooms/${code}/state`, {
    headers: token ? { [role === "host" ? "x-host-token" : "x-judge-token"]: token } : {}
  }),
  join: (code: string, name: string) => request<{ judgeToken: string }>(`/api/rooms/${code}/join`, { method: "POST", body: JSON.stringify({ name }) }),
  score: (code: string, token: string, value: number) => request<{ ok: true }>(`/api/rooms/${code}/score`, {
    method: "POST", headers: { "x-judge-token": token }, body: JSON.stringify({ value })
  }),
  action: (code: string, token: string, body: unknown) => request<{ ok: true }>(`/api/rooms/${code}/action`, {
    method: "POST", headers: { "x-host-token": token }, body: JSON.stringify(body)
  }),
  settings: (code: string, token: string, body: unknown) => request<{ ok: true }>(`/api/rooms/${code}/settings`, {
    method: "PATCH", headers: { "x-host-token": token }, body: JSON.stringify(body)
  })
};
