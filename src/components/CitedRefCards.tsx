import { Drawer, Tag } from "tdesign-react";
import { useState } from "react";
import type { CitedRef } from "../domain/types";

export interface CitedRefCardsProps {
  refs: CitedRef[];
}

const SOURCE_LABEL: Record<CitedRef["sourceType"], string> = {
  knowledge: "知识库",
  crm: "会员数据",
  policy: "政策库",
  material: "素材库"
};

/** 来源卡片：点击在抽屉里查看素材原文 */
export default function CitedRefCards({ refs }: CitedRefCardsProps): JSX.Element {
  const [active, setActive] = useState<CitedRef | null>(null);

  if (refs.length === 0) {
    return <div className="refs-empty" data-testid="cited-refs-empty">本章未引用素材</div>;
  }

  return (
    <div className="refs" data-testid="cited-refs">
      <div className="refs-head">引用来源（{refs.length}）</div>
      <div className="refs-grid">
        {refs.map((ref) => (
          <button
            type="button"
            key={ref.id}
            className="ref-card"
            onClick={() => setActive(ref)}
            data-testid={`ref-card-${ref.id}`}
          >
            <span className="ref-title">{ref.title}</span>
            <span className="ref-meta">
              <Tag size="small" variant="light">
                {SOURCE_LABEL[ref.sourceType]}
              </Tag>
              <span className="ref-date">{ref.updatedAt}</span>
            </span>
            <span className="ref-excerpt">{ref.excerpt.slice(0, 46)}…</span>
          </button>
        ))}
      </div>
      <Drawer
        visible={active !== null}
        header={active ? active.title : ""}
        size="420px"
        onClose={() => setActive(null)}
        footer={false}
      >
        {active ? (
          <div className="ref-drawer" data-testid="ref-drawer-body">
            <p className="ref-drawer-meta">
              {SOURCE_LABEL[active.sourceType]} · 更新于 {active.updatedAt}
            </p>
            <p>{active.excerpt}</p>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
