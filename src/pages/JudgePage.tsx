import { FormEvent, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";
import { useRoom } from "../useRoom";
import { Countdown } from "../components/Countdown";
import { ScoreInput } from "../components/ScoreInput";

export function JudgePage() {
  const code = useParams().code!.toUpperCase();
  const [token, setToken] = useState(() => localStorage.getItem(`judge:${code}`) ?? "");
  const [name, setName] = useState("");
  const [joinError, setJoinError] = useState("");
  const { state, error, reload } = useRoom(code, token || undefined, token ? "judge" : undefined);
  const join = async (event: FormEvent) => {
    event.preventDefault(); setJoinError("");
    try { const result = await api.join(code, name); localStorage.setItem(`judge:${code}`, result.judgeToken); setToken(result.judgeToken); }
    catch (err) { setJoinError(err instanceof Error ? err.message : "加入失败"); }
  };
  if (error && !state) return <main className="center-state"><h2>连接失败</h2><p>{error}</p></main>;
  if (!state) return <main className="center-state">正在连接房间…</main>;
  if (state.role !== "judge") return <main className="judge-shell"><section className="join-card"><div className="brand-mark">评</div><p className="eyebrow">房间 {code}</p><h1>{state.name}</h1><p className="muted">输入你的姓名，进入评委席后即可参与后续轮次。</p><form onSubmit={(e) => void join(e)}><input autoFocus placeholder="你的姓名" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} />{joinError && <p className="error">{joinError}</p>}<button className="primary wide" disabled={!name.trim() || state.seatsLocked}>{state.seatsLocked ? "评委席已锁定" : "进入评委席"}</button></form></section></main>;

  const unavailable = !state.current || !state.judges.find((judge) => judge.id === state.myJudgeId)?.included || state.current.phase === "RESULT" || state.current.phase === "COMPLETED";
  return <main className="judge-shell"><header className="judge-header"><div><p className="eyebrow">房间 {code}</p><h1>{state.name}</h1></div><span className="live-dot">实时连接</span></header><section className="judge-stage"><div className="round-heading"><span>当前作品</span><strong>{state.current ? `#${state.current.sequence} ${state.current.name}` : "等待主持人选择作品"}</strong></div><Countdown current={state.current} duration={state.durationSeconds} />{state.current && <ScoreInput initial={state.myScore} disabled={unavailable} onSubmit={async (value) => { await api.score(code, token, value); await reload(); }} />}{unavailable && state.current && state.current.phase !== "RESULT" && state.current.phase !== "COMPLETED" && <p className="notice">你未被列入本轮评委名单，将从下一轮开始参与。</p>}</section></main>;
}
