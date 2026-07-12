import { useParams } from "react-router-dom";
import { useRoom } from "../useRoom";
import { Countdown } from "../components/Countdown";

export function DisplayPage() {
  const code = useParams().code!.toUpperCase();
  const { state, error } = useRoom(code);
  if (error) return <main className="display-shell"><h1>{error}</h1></main>;
  if (!state) return <main className="display-shell"><h1>正在连接…</h1></main>;
  return <main className={`display-shell ${state.current?.phase === "RESULT" ? "show-result" : ""}`}><header><span>{state.name}</span><code>{code}</code></header><section><p className="display-sequence">{state.current ? `作品 ${String(state.current.sequence).padStart(2, "0")}` : "WAITING"}</p><h1>{state.current?.name ?? "等待评审开始"}</h1><Countdown current={state.current} duration={state.durationSeconds} /></section><footer>快闪演示 · 实时评分</footer></main>;
}
