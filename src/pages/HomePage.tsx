import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";

export function HomePage() {
  const navigate = useNavigate();
  const [name, setName] = useState("快闪演示评分");
  const [duration, setDuration] = useState(60);
  const [rows, setRows] = useState("作品 1 | 80\n作品 2 | 80\n作品 3 | 80");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const create = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const entries = rows.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
        const parts = line.split("|");
        return { name: parts[0]?.trim(), preScore: Number(parts[1]?.trim()) };
      });
      const result = await api.createRoom({ name, durationSeconds: duration, entries });
      localStorage.setItem(`host:${result.code}`, result.hostToken);
      navigate(`/room/${result.code}/host?token=${encodeURIComponent(result.hostToken)}`);
    } catch (err) { setError(err instanceof Error ? err.message : "创建失败"); }
    finally { setBusy(false); }
  };

  return <main className="landing">
    <section className="hero"><div className="brand-mark">闪</div><p className="eyebrow">FLASH SCORE</p><h1>把舞台留给演讲，<br />把节奏交给系统。</h1><p>一分钟快闪演示，实时评分、自动轮转、移动端即开即用。</p></section>
    <section className="create-card">
      <div className="tabs"><span className="active">创建活动</span><span>公网实时协作</span></div>
      <form onSubmit={(event) => void create(event)}>
        <label>活动名称<input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></label>
        <label>每人演示时间（秒）<input type="number" min={10} max={600} value={duration} onChange={(e) => setDuration(Number(e.target.value))} /></label>
        <label>作品顺序与预评分 <small>每行格式：作品名称 | 预评分</small><textarea rows={7} value={rows} onChange={(e) => setRows(e.target.value)} /></label>
        {error && <p className="error">{error}</p>}
        <button className="primary wide" disabled={busy}>{busy ? "正在创建…" : "创建评分房间"}</button>
      </form>
      <div className="join-line"><input placeholder="输入 6 位房间码" value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} maxLength={6} /><button onClick={() => navigate(`/room/${joinCode}/judge`)} disabled={joinCode.length !== 6}>进入评委席</button></div>
    </section>
  </main>;
}
