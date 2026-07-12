import type { RoomState } from "../../shared/types";

export function ResultPanel({ current }: { current: RoomState["current"] }) {
  if (!current?.finalScore && current?.finalScore !== 0) return null;
  return <div className="result-panel"><div><span>最终得分</span><strong>{current.finalScore.toFixed(1)}</strong></div>{current.highRemoved !== undefined && <p>剔除最高分：{current.highRemoved ?? "未触发"}　剔除最低分：{current.lowRemoved ?? "未触发"}</p>}</div>;
}
