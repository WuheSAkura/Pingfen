import type { JudgeView } from "../../shared/types";

export function JudgeRoster({ judges, onExclude }: { judges: JudgeView[]; onExclude?: (id: string) => void }) {
  return <div className="judge-list">
    {judges.length === 0 && <p className="muted">等待评委加入</p>}
    {judges.map((judge) => <div className="judge-row" key={judge.id}>
      <span className={`presence ${judge.online ? "online" : ""}`} />
      <strong>{judge.name}</strong>
      <span className={`status-pill ${judge.submitted ? "done" : ""}`}>{judge.included ? (judge.submitted ? `已提交${judge.score !== undefined ? ` · ${judge.score.toFixed(1)}` : ""}` : "待提交") : "未参与本轮"}</span>
      {onExclude && judge.included && !judge.submitted && <button className="text-button danger" onClick={() => onExclude(judge.id)}>排除缺席</button>}
    </div>)}
  </div>;
}
