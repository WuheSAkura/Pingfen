import type { EntryView } from "../../shared/types";

export function EntryNavigator({ entries, currentId, onOpen }: { entries: EntryView[]; currentId?: string; onOpen: (id: string) => void }) {
  return <div className="entry-grid">{entries.map((entry) => <button key={entry.id} className={`entry-card ${entry.id === currentId ? "current" : ""}`} onClick={() => onOpen(entry.id)}>
    <span>#{entry.sequence}</span><strong>{entry.name}</strong><em>{entry.finalScore !== null ? entry.finalScore.toFixed(1) : entry.status === "SKIPPED" ? "已跳过" : entry.status === "ACTIVE" ? "进行中" : "待评"}</em>
  </button>)}</div>;
}
