import { useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useRoom } from "../useRoom";
import { Countdown } from "../components/Countdown";
import { JudgeRoster } from "../components/JudgeRoster";
import { EntryNavigator } from "../components/EntryNavigator";
import { ResultPanel } from "../components/ResultPanel";
import { RoomQrCode } from "../components/RoomQrCode";

export function HostPage() {
  const code = useParams().code!.toUpperCase();
  const [query] = useSearchParams();
  const token = query.get("token") ?? localStorage.getItem(`host:${code}`) ?? "";
  if (token) localStorage.setItem(`host:${code}`, token);
  const { state, error } = useRoom(code, token, "host");
  const [message, setMessage] = useState("");
  const action = async (body: Record<string, unknown>) => {
    setMessage("");
    try { await api.action(code, token, body); }
    catch (err) { setMessage(err instanceof Error ? err.message : "操作失败"); }
  };
  const settings = async (body: Record<string, unknown>) => {
    try { await api.settings(code, token, body); }
    catch (err) { setMessage(err instanceof Error ? err.message : "操作失败"); }
  };
  const currentIndex = useMemo(() => state?.entries.findIndex((entry) => entry.id === state.current?.entryId) ?? -1, [state]);
  if (error) return <main className="center-state"><h2>无法进入主持台</h2><p>{error}</p></main>;
  if (!state) return <main className="center-state">正在连接房间…</main>;
  const phase = state.current?.phase;

  return <main className="host-shell">
    <header className="topbar"><div><p className="eyebrow">主持控制台 · 房间 {code}</p><h1>{state.name}</h1></div><div className="header-actions"><a className="button ghost" href={`/room/${code}/display`} target="_blank">打开投屏页</a><button className="ghost" onClick={() => {
      fetch(`/api/rooms/${code}/export`, { headers: { "x-host-token": token } }).then(async (response) => {
        if (!response.ok) throw new Error("导出失败");
        const link = document.createElement("a"); link.href = URL.createObjectURL(await response.blob()); link.download = `${state.name}-评分结果.xlsx`; link.click(); URL.revokeObjectURL(link.href);
      }).catch((err) => setMessage(err.message));
    }}>导出 Excel</button></div></header>

    <section className="host-grid">
      <div className="stage-panel panel">
        <div className="round-heading"><span>当前作品</span><strong>{state.current ? `#${state.current.sequence} ${state.current.name}` : "尚未选择作品"}</strong></div>
        <Countdown current={state.current} duration={state.durationSeconds} />
        <ResultPanel current={state.current} />
        <div className="control-row">
          <button className="primary" disabled={!state.current || phase === "COUNTDOWN" || phase === "TIMER" || phase === "RESULT"} onClick={() => void action({ action: "countdown" })}>3 · 2 · 1 开始</button>
          {phase === "PAUSED" ? <button onClick={() => void action({ action: "resume" })}>继续</button> : <button disabled={phase !== "TIMER" && phase !== "COUNTDOWN"} onClick={() => void action({ action: "pause" })}>暂停</button>}
          <button disabled={!state.current} onClick={() => void action({ action: "reset" })}>重置计时</button>
          <button disabled={!state.current} onClick={() => void action({ action: "finish" })}>按已交分结束</button>
        </div>
        <div className="control-row secondary">
          <button disabled={currentIndex <= 0} onClick={() => void action({ action: "open", entryId: state.entries[currentIndex - 1]?.id })}>← 退回上一序号</button>
          <button className="danger" disabled={!state.current} onClick={() => void action({ action: "skip" })}>跳过当前作品</button>
          <button disabled={currentIndex < 0 || currentIndex >= state.entries.length - 1} onClick={() => void action({ action: "open", entryId: state.entries[currentIndex + 1]?.id })}>下一序号 →</button>
        </div>
        {message && <p className="error">{message}</p>}
      </div>

      <aside className="side-stack">
        <div className="panel"><RoomQrCode code={code} /></div>
        <div className="panel"><div className="panel-title"><h2>评委席</h2><button className="text-button" onClick={() => void settings({ seatsLocked: !state.seatsLocked })}>{state.seatsLocked ? "解锁席位" : "锁定席位"}</button></div><JudgeRoster judges={state.judges} onExclude={(judgeId) => void action({ action: "exclude-judge", judgeId })} /></div>
        <div className="panel switches"><label><input type="checkbox" checked={state.autoAdvance} onChange={(e) => void settings({ autoAdvance: e.target.checked })} /> 结果展示 3 秒后自动进入下一作品</label></div>
      </aside>
    </section>

    <section className="panel entries-panel"><div className="panel-title"><div><p className="eyebrow">作品队列</p><h2>点击任意作品可跳转或重新评审</h2></div><span>{state.entries.filter((entry) => entry.status === "COMPLETED").length} / {state.entries.length} 已完成</span></div><EntryNavigator entries={state.entries} currentId={state.current?.entryId} onOpen={(entryId) => void action({ action: "open", entryId })} /></section>
  </main>;
}
