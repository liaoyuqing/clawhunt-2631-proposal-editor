import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, MessagePlugin, Radio, RadioGroup, Space, Tag } from "tdesign-react";
import type { ProposalApi } from "../api/mockProposalApi";
import { mockProposalApi } from "../api/mockProposalApi";
import type { Chapter, ProposalDoc, ProposalStatus, RichBlock } from "../domain/types";
import { evaluateSubmitGate } from "../domain/gating";
import ChapterList from "../components/ChapterList";
import ChapterEditor from "../components/ChapterEditor";

export interface ProposalEditorPageProps {
  proposalId?: string;
  api?: ProposalApi;
  /** 演示用：切换 4 种状态，仅影响演示环境的取数 */
  onScenarioChange?: (scenario: ProposalStatus) => void;
}

const STATUS_THEME: Record<ProposalStatus, "default" | "warning" | "primary" | "success"> = {
  draft: "default",
  partial_failed: "warning",
  review_pending: "primary",
  approved: "success"
};

const STATUS_TEXT: Record<ProposalStatus, string> = {
  draft: "草稿生成中",
  partial_failed: "部分章节失败",
  review_pending: "待复核",
  approved: "复核已通过"
};

/** 工作台页面 /workbench/proposals/:id —— 招商方案书编辑页 */
export default function ProposalEditorPage({
  proposalId = "demo-partial-failed",
  api = mockProposalApi,
  onScenarioChange
}: ProposalEditorPageProps): JSX.Element {
  const [doc, setDoc] = useState<ProposalDoc | null>(null);
  const [activeId, setActiveId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(
    async (id: string) => {
      setLoading(true);
      setLoadError(null);
      try {
        const loaded = await api.loadProposal(id);
        setDoc(loaded);
        setActiveId(loaded.chapters[0]?.id ?? "");
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [api]
  );

  useEffect(() => {
    void load(proposalId);
  }, [load, proposalId]);

  const patchChapter = useCallback((chapterId: string, next: Partial<Chapter>) => {
    setDoc((current) =>
      current
        ? {
            ...current,
            chapters: current.chapters.map((item) => (item.id === chapterId ? { ...item, ...next } : item))
          }
        : current
    );
  }, []);

  const handleRewrite = useCallback(
    async (chapterId: string, instruction: string) => {
      if (!doc) return;
      const updated = await api.rewriteChapter(doc.id, { chapterId, instruction });
      patchChapter(chapterId, updated);
    },
    [api, doc, patchChapter]
  );

  const handleRetry = useCallback(
    async (chapterId: string) => {
      if (!doc) return;
      const updated = await api.retryChapter(doc.id, chapterId);
      patchChapter(chapterId, updated);
    },
    [api, doc, patchChapter]
  );

  const handleToggleLock = useCallback(
    async (chapterId: string) => {
      if (!doc) return;
      const updated = await api.toggleLock(doc.id, chapterId);
      patchChapter(chapterId, updated);
    },
    [api, doc, patchChapter]
  );

  const handleSaveBlocks = useCallback(
    async (chapterId: string, blocks: RichBlock[]) => {
      if (!doc) return;
      const updated = await api.saveChapterBlocks(doc.id, chapterId, blocks);
      patchChapter(chapterId, updated);
    },
    [api, doc, patchChapter]
  );

  const handleVerifyClaim = useCallback(
    async (chapterId: string, claimId: string, verified: boolean) => {
      if (!doc) return;
      const claims = await api.setClaimVerified(doc.id, chapterId, claimId, verified);
      patchChapter(chapterId, { claims });
    },
    [api, doc, patchChapter]
  );

  const handleRemoveClaim = useCallback(
    async (chapterId: string, claimId: string) => {
      if (!doc) return;
      const claims = await api.removeClaim(doc.id, chapterId, claimId);
      patchChapter(chapterId, { claims });
    },
    [api, doc, patchChapter]
  );

  const gate = useMemo(() => (doc ? evaluateSubmitGate(doc) : null), [doc]);
  const activeChapter = doc?.chapters.find((item) => item.id === activeId) ?? doc?.chapters[0];

  const handleSubmitReview = async (): Promise<void> => {
    if (!doc || !gate?.enabled) return;
    setSubmitting(true);
    try {
      const result = await api.submitReview(doc.id);
      setDoc({ ...doc, status: result.status, reviewNote: "已提交复核，等待核心团队审核。" });
      MessagePlugin.success("已提交复核");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="page-loading" data-testid="page-loading">
        正在加载方案…
      </div>
    );
  }

  if (loadError || !doc || !activeChapter || !gate) {
    return (
      <div className="page-error" data-testid="page-error">
        <Alert
          theme="error"
          message={
            <div>
              <strong>方案加载失败</strong>
              <p>{loadError ?? "未知错误"}</p>
            </div>
          }
        />
      </div>
    );
  }

  const failedCount = doc.chapters.filter((chapter) => chapter.status === "failed").length;
  const generatingCount = doc.chapters.filter((chapter) => chapter.status === "generating").length;

  return (
    <div className="page" data-testid="proposal-editor-page">
      <div className="watermark" aria-hidden="true" data-testid="draft-watermark">
        {Array.from({ length: 12 }, (_, index) => (
          <span key={index}>草稿 · 仅内部</span>
        ))}
      </div>

      <header className="page-header">
        <div className="page-header-main">
          <div className="breadcrumb">工作台 / 招商方案 / {doc.id}</div>
          <h1>{doc.title}</h1>
          <div className="page-sub">
            <span>{doc.projectName}</span>
            <span>·</span>
            <span>更新于 {doc.updatedAt}</span>
          </div>
        </div>

        <div className="page-status" data-testid="review-status">
          <Space size={8} breakLine>
            <Tag theme={STATUS_THEME[doc.status]} variant="light" size="large" data-testid="review-status-tag">
              {STATUS_TEXT[doc.status]}
            </Tag>
            <span className="unverified-count" data-testid="unverified-count">
              未核实条目 <strong>{gate.unverifiedCount}</strong> 条
            </span>
            {failedCount > 0 ? (
              <Tag theme="danger" variant="light">
                失败 {failedCount} 章
              </Tag>
            ) : null}
            {generatingCount > 0 ? (
              <Tag theme="primary" variant="light">
                生成中 {generatingCount} 章
              </Tag>
            ) : null}
          </Space>

          <Space size={8} className="page-status-actions" breakLine>
            <Button
              theme="primary"
              disabled={!gate.enabled}
              loading={submitting}
              onClick={() => void handleSubmitReview()}
              data-testid="btn-submit-review"
              title={gate.enabled ? "提交核心团队复核" : gate.reason}
            >
              提交复核
            </Button>
            <span className="submit-hint" data-testid="submit-hint">
              {gate.enabled ? "已满足提交条件" : `提交复核已禁用：${gate.reason || "方案当前状态不允许提交"}`}
            </span>
          </Space>

          {onScenarioChange ? (
            <div className="scenario-switch" data-testid="scenario-switch">
              <span className="scenario-label">演示状态</span>
              <RadioGroup
                size="small"
                value={doc.status}
                onChange={(value) => onScenarioChange(value as ProposalStatus)}
              >
                <Radio value="draft">生成中</Radio>
                <Radio value="partial_failed">部分失败</Radio>
                <Radio value="review_pending">待复核</Radio>
                <Radio value="approved">已通过</Radio>
              </RadioGroup>
            </div>
          ) : null}
        </div>
      </header>

      {doc.reviewNote ? (
        <div className="page-note" data-testid="review-note">
          <Alert theme={doc.status === "approved" ? "success" : "info"} message={doc.reviewNote} />
        </div>
      ) : null}

      <main className="page-body">
        <ChapterList chapters={doc.chapters} activeId={activeChapter.id} onSelect={setActiveId} />
        <ChapterEditor
          key={activeChapter.id}
          chapter={activeChapter}
          readOnlyProposal={doc.status === "approved"}
          onRewrite={handleRewrite}
          onRetry={handleRetry}
          onToggleLock={handleToggleLock}
          onSaveBlocks={handleSaveBlocks}
          onVerifyClaim={handleVerifyClaim}
          onRemoveClaim={handleRemoveClaim}
        />
      </main>

      <footer className="page-footer">
        本页数据全部为虚构演示数据 · 接口为 mock，对接点见 README
      </footer>
    </div>
  );
}
