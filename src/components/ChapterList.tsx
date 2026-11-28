import { Tag, Tooltip } from "tdesign-react";
import type { Chapter } from "../domain/types";
import { FILL_MODE_LABEL, statusLabel } from "../domain/gating";

export interface ChapterListProps {
  chapters: Chapter[];
  activeId: string;
  onSelect: (chapterId: string) => void;
}

const STATUS_THEME: Record<Chapter["status"], "default" | "success" | "warning" | "danger" | "primary"> = {
  generating: "primary",
  generated: "success",
  failed: "danger",
  locked: "warning",
  pending_fill: "default"
};

const FILL_ICON: Record<Chapter["fillMode"], string> = {
  ai: "AI",
  program: "PG",
  fixed: "FX",
  manual: "MN"
};

/** 左侧 9 章目录：填充方式图标 + 状态徽标 + 待核实条数 */
export default function ChapterList({ chapters, activeId, onSelect }: ChapterListProps): JSX.Element {
  return (
    <nav className="chapter-list" aria-label="方案章节目录" data-testid="chapter-list">
      <div className="chapter-list-head">方案目录（9 章）</div>
      <ul>
        {chapters.map((chapter) => {
          const pendingClaims = chapter.claims.filter((claim) => !claim.verified).length;
          return (
            <li key={chapter.id}>
              <button
                type="button"
                className={`chapter-item${chapter.id === activeId ? " is-active" : ""}`}
                onClick={() => onSelect(chapter.id)}
                data-testid={`chapter-item-${chapter.id}`}
                aria-current={chapter.id === activeId ? "true" : undefined}
              >
                <span className={`fill-icon fill-${chapter.fillMode}`} title={`填充方式：${FILL_MODE_LABEL[chapter.fillMode]}`}>
                  {FILL_ICON[chapter.fillMode]}
                </span>
                <span className="chapter-index">{chapter.index}</span>
                <span className="chapter-title">{chapter.title}</span>
                <span className="chapter-meta">
                  <Tag size="small" theme={STATUS_THEME[chapter.status]} variant="light">
                    {statusLabel(chapter)}
                  </Tag>
                  {pendingClaims > 0 ? (
                    <Tooltip content="待核实条目">
                      <Tag size="small" theme="warning" variant="outline">
                        {pendingClaims}
                      </Tag>
                    </Tooltip>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
