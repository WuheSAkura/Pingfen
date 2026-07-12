import { useEffect, useState } from "react";

export function ScoreInput({ initial, disabled, onSubmit }: { initial: number | null | undefined; disabled: boolean; onSubmit: (value: number) => Promise<void> }) {
  const [value, setValue] = useState(initial?.toString() ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => setValue(initial?.toString() ?? ""), [initial]);
  const submit = async () => {
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0 || number > 100 || Math.abs(number * 10 - Math.round(number * 10)) >= 1e-8) return setMessage("请输入 0～100，最多一位小数");
    setBusy(true); setMessage("");
    try { await onSubmit(number); setMessage("评分已提交，本轮结算前仍可修改"); }
    catch (err) { setMessage(err instanceof Error ? err.message : "提交失败"); }
    finally { setBusy(false); }
  };
  return <div className="score-box">
    <label htmlFor="score">我的评分</label>
    <div className="score-entry"><input id="score" inputMode="decimal" placeholder="0–100" value={value} disabled={disabled || busy} onChange={(e) => setValue(e.target.value)} /><button className="primary" disabled={disabled || busy} onClick={() => void submit()}>{initial == null ? "提交评分" : "更新评分"}</button></div>
    {message && <p className="form-message">{message}</p>}
  </div>;
}
