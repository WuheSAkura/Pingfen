import { useEffect, useState } from "react";
import type { RoomState } from "../../shared/types";

export function Countdown({ current, duration }: { current: RoomState["current"]; duration: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, []);
  if (!current) return <div className="timer idle">等待开始</div>;

  const end = current.phaseEndsAt ? new Date(current.phaseEndsAt).getTime() : null;
  const remaining = end ? Math.max(0, end - now) : (current.remainingMs ?? duration * 1000);
  if (current.phase === "COUNTDOWN") return <div className="prep-count" key={Math.ceil(remaining / 1000)}>{Math.max(1, Math.ceil(remaining / 1000))}</div>;
  if (current.phase === "RESULT" || current.phase === "COMPLETED") {
    return <div className="result-score"><span>最终得分</span><strong>{current.finalScore?.toFixed(1) ?? "—"}</strong></div>;
  }
  const seconds = Math.ceil(remaining / 1000);
  const min = Math.floor(seconds / 60);
  const sec = String(seconds % 60).padStart(2, "0");
  const urgent = current.phase === "TIMER" && remaining <= 10_000;
  const label = current.phase === "READY" ? "准备就绪" : current.phase === "PAUSED" ? "已暂停" : current.phase === "SCORING" ? "请评委提交评分" : "演示计时";
  return <div className={`timer ${urgent ? "urgent" : ""}`}><small>{label}</small><strong>{min}:{sec}</strong>{urgent && <em>最后 {seconds} 秒</em>}</div>;
}
