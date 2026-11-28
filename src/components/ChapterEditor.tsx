import { useEffect, useRef, useState } from "react";
import { Alert, Button, Dialog, MessagePlugin, Space, Tag, Textarea } from "tdesign-react";
import type { Chapter, RichBlock } from "../domain/types";
import {
  canLock,
  canRewrite,
  isValidRewriteInstruction,
  REWRITE_INSTRUCTION_LIMIT,
  statusLabel
} from "../domain/gating";
import { blocksToHtml, sanitizeHtml } from "../domain/richtext";
import ClaimChecklist from "./ClaimChecklist";
import CitedRefCards from "./CitedRefCards";
import VersionCompare from "./VersionCompare";

export interface ChapterEditorProps {
  chapter: Chapter;
  readOnlyProposal: boolean;
  onRewrite: (chapterId: string, instruction: string) => Promise<void>;
  onRetry: (chapterId: string) => Promise<void>;
  onToggleLock: (chapterId: string) => Promise<void>;
  onSaveBlocks: (chapterId: string, blocks: RichBlock[]) => Promise<void>;
  onVerifyClaim: (chapterId: string, claimId: string, verified: boolean) => Promise<void>;
  onRemoveClaim: (chapterId: string, claimId: string) => Promise<void>;
}

const FILL_MODE_TEXT: Record<Chapter["fillMode"], string> = {
  ai: "AI",
  program: "程序",
  fixed: "固定",
  manual: "人工"
};

/** 章节编辑区：富文本（仅段落/列表/加粗）、来源卡片、待核实清单、三种章节操作 */
export default function ChapterEditor({
  chapter,
  readOnlyProposal,
  onRewrite,
  onRetry,
  onToggleLock,
  onSaveBlocks,
  onVerifyClaim,
  onRemoveClaim
}: ChapterEditorProps): JSX.Element {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const [instruction, setInstruction] = useState("");
  const [rewriteVisible, setRewriteVisible] = useState(false);
  const [versionVisible, setVersionVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const rewriteEnabled = canRewrite(chapter) && !readOnlyProposal;
  const lockEnabled = canLock(chapter) && !readOnlyProposal;
  const editable = chapter.fillMode === "ai" && chapter.status !== "locked" && !readOnlyProposal;
  const showBody = chapter.status !== "generating" && chapter.status !== "failed" && chapter.index !== 7;
  const instructionLength = Array.from(instruction.trim()).length;
  const instructionOk = isValidRewriteInstruction(instruction);

  // 章节或版本变化时用受控 HTML 回填编辑区（只会出现 p / ul / ol / li / strong）
  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.innerHTML = blocksToHtml(chapter.blocks);
      setDirty(false);
    }
  }, [chapter.id, chapter.blocks]);

  const run = async (task: () => Promise<void>): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const readBlocks = (): RichBlock[] => {
    const html = editorRef.current?.innerHTML ?? "";
    return sanitizeHtml(html);
  };

  const handleSave = (): void => {
    void run(async () => {
      await onSaveBlocks(chapter.id, readBlocks());
      MessagePlugin.success("本章已保存，历史版本已记录");
    });
  };

  const applyFormat = (command: "bold" | "insertUnorderedList" | "insertOrderedList"): void => {
    if (!editable) return;
    editorRef.current?.focus();
    // execCommand 已标记废弃，但仍是浏览器原生富文本唯一可用入口；
    // 保存时会走 sanitizeHtml 白名单，任何表格/图片/颜色都会被剔除。
    document.execCommand(command, false);
    setDirty(true);
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLDivElement>): void => {
    // 粘贴走白名单：表格、图片、颜色、字体一律只保留文字与加粗
    event.preventDefault();
    const html = event.clipboardData.getData("text/html");
    const text = event.clipboardData.getData("text/plain");
    const cleaned = html
      ? blocksToHtml(sanitizeHtml(html))
      : blocksToHtml(sanitizeHtml(text.replace(/&/g, "&amp;").replace(/</g, "&lt;")));
    document.execCommand("insertHTML", false, cleaned);
    setDirty(true);
  };

  const handleRewrite = (): void => {
    void run(async () => {
      await onRewrite(chapter.id, instruction.trim());
      setRewriteVisible(false);
      setInstruction("");
      MessagePlugin.success("已按要求重写本章");
    });
  };

  const handleRetry = (): void => {
    void run(async () => {
      await onRetry(chapter.id);
      MessagePlugin.success("已重新生成本章");
    });
  };

  return (
    <section className="chapter-editor" data-testid="chapter-editor" aria-label="章节编辑区">
      <header className="ce-head">
        <div>
          <h2>
            第 {chapter.index} 章 · {chapter.title}
          </h2>
          <Space size={8}>
            <Tag variant="light">填充方式：{FILL_MODE_TEXT[chapter.fillMode]}</Tag>
            <Tag
              variant="light"
              theme={chapter.status === "failed" ? "danger" : chapter.status === "locked" ? "warning" : "success"}
            >
              {statusLabel(chapter)}
            </Tag>
            {chapter.fillMode === "program" ? (
              <Tag theme="primary" variant="light" data-testid="program-badge">
                程序生成
              </Tag>
            ) : null}
            {chapter.fillMode === "fixed" ? (
              <Tag theme="default" variant="light" data-testid="fixed-badge">
                固定条款 · 只读
              </Tag>
            ) : null}
          </Space>
        </div>
        <Space size={8} breakLine>
          <Button
            theme="primary"
            variant="outline"
            disabled={!rewriteEnabled}
            onClick={() => setRewriteVisible(true)}
            data-testid="btn-rewrite"
            title={rewriteEnabled ? "按改写要求重新生成本章" : "已锁定或当前章节不支持重写"}
          >
            按要求重写
          </Button>
          <Button
            variant="outline"
            disabled={!lockEnabled}
            onClick={() => void run(async () => onToggleLock(chapter.id))}
            data-testid="btn-lock"
          >
            {chapter.status === "locked" ? "解锁本章" : "锁定本章"}
          </Button>
          <Button
            variant="text"
            disabled={chapter.versions.length < 2}
            onClick={() => setVersionVisible(true)}
            data-testid="btn-versions"
          >
            查看历史版本{chapter.versions.length > 1 ? `（${chapter.versions.length}）` : ""}
          </Button>
        </Space>
      </header>

      {chapter.status === "generating" ? (
        <div className="ce-generating" data-testid="chapter-generating">
          <Alert theme="info" message="本章正在生成，生成完成后可编辑。" />
          <div className="skeleton" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>
      ) : null}

      {chapter.status === "failed" ? (
        <div className="ce-failed" data-testid="chapter-failed">
          <Alert
            theme="error"
            message={
              <div className="ce-failed-message">
                <strong>本章生成失败</strong>
                <p>{chapter.failureMessage ?? "生成过程被中断，可单独重试本章。"}</p>
              </div>
            }
          />
          <div className="ce-failed-actions">
            <Button
              theme="danger"
              size="small"
              loading={busy}
              onClick={handleRetry}
              data-testid={`btn-retry-${chapter.id}`}
            >
              重试本章
            </Button>
            <span className="ce-failed-hint">重试只影响本章，其他章节不受影响。</span>
          </div>
        </div>
      ) : null}

      {chapter.index === 7 ? (
        <div className="quote-block" data-testid="quote-block">
          {chapter.quoteApproved ? (
            <div className="quote-table">
              {chapter.blocks.map((block) => (
                <p key={block.id}>
                  {block.kind === "paragraph"
                    ? block.runs.map((run) => run.text).join("")
                    : block.items.map((item) => item.map((r) => r.text).join("")).join("；")}
                </p>
              ))}
            </div>
          ) : (
            <div className="quote-placeholder" data-testid="quote-placeholder">
              报价单尚未审批，报价表暂不显示。审批通过后此处自动填充。
            </div>
          )}
        </div>
      ) : null}

      {showBody ? (
        <div className="ce-body">
          {chapter.fillMode === "ai" ? (
            <div className="ce-richtext" data-testid="chapter-richtext">
              <div className="ce-toolbar" role="toolbar" aria-label="富文本工具栏">
                <button
                  type="button"
                  className="ce-tool"
                  disabled={!editable}
                  onClick={() => applyFormat("bold")}
                  data-testid="tool-bold"
                  title="加粗（选中文字后点击）"
                >
                  <strong>B</strong> 加粗
                </button>
                <button
                  type="button"
                  className="ce-tool"
                  disabled={!editable}
                  onClick={() => applyFormat("insertUnorderedList")}
                  data-testid="tool-ul"
                  title="无序列表"
                >
                  • 无序列表
                </button>
                <button
                  type="button"
                  className="ce-tool"
                  disabled={!editable}
                  onClick={() => applyFormat("insertOrderedList")}
                  data-testid="tool-ol"
                  title="有序列表"
                >
                  1. 有序列表
                </button>
                <span className="ce-toolbar-hint">仅段落 / 列表 / 加粗</span>
              </div>
              <div
                ref={editorRef}
                className={"ce-richtext-body" + (editable ? "" : " is-readonly")}
                contentEditable={editable}
                suppressContentEditableWarning
                onInput={() => setDirty(true)}
                onPaste={handlePaste}
                data-testid="richtext-input"
                data-editable={editable ? "true" : "false"}
                aria-label="章节正文编辑器"
                role="textbox"
                aria-multiline="true"
                aria-readonly={editable ? "false" : "true"}
                spellCheck={false}
              />
              <div className="ce-richtext-tools">
                <Space size={8}>
                  <Button
                    size="small"
                    theme="primary"
                    disabled={!editable || busy}
                    onClick={handleSave}
                    data-testid="btn-save"
                  >
                    保存本章
                  </Button>
                  <Button
                    size="small"
                    variant="text"
                    disabled={!editable}
                    onClick={() => {
                      if (editorRef.current) editorRef.current.innerHTML = blocksToHtml(chapter.blocks);
                      setDirty(false);
                    }}
                  >
                    还原
                  </Button>
                </Space>
                <span className="ce-hint">
                  粘贴表格或图片会被自动剔除，只保留文字、列表与加粗。
                  {chapter.status === "locked" ? " 本章已锁定，编辑与重写均已禁用。" : ""}
                  {dirty ? " 有未保存的修改。" : ""}
                </span>
              </div>
            </div>
          ) : null}

          {chapter.fillMode === "manual" || chapter.fillMode === "fixed" ? (
            <div className="ce-readonly-text" data-testid="chapter-readonly-text">
              {chapter.blocks.map((block) => (
                <p key={block.id}>
                  {block.kind === "paragraph"
                    ? block.runs.map((run) =>
                        run.bold ? <strong key={run.text}>{run.text}</strong> : <span key={run.text}>{run.text}</span>
                      )
                    : block.items.map((item) => item.map((r) => r.text).join("")).join("；")}
                </p>
              ))}
              {chapter.fillMode === "manual" ? (
                <p className="ce-hint">人工章节由招商业务员直接填写，不参与 AI 重写。</p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {chapter.citedRefs.length > 0 ? <CitedRefCards refs={chapter.citedRefs} /> : null}

      {chapter.fillMode !== "program" ? (
        <ClaimChecklist
          claims={chapter.claims}
          disabled={readOnlyProposal}
          onVerify={(claimId, verified) => void run(async () => onVerifyClaim(chapter.id, claimId, verified))}
          onRemove={(claimId) => void run(async () => onRemoveClaim(chapter.id, claimId))}
        />
      ) : null}

      {error ? <Alert theme="error" message={error} data-testid="chapter-error" /> : null}

      <Dialog
        visible={rewriteVisible}
        header="按要求重写本章"
        width={560}
        confirmBtn={{ content: "开始重写", disabled: !instructionOk || busy, loading: busy }}
        onConfirm={handleRewrite}
        onClose={() => setRewriteVisible(false)}
        onCancel={() => setRewriteVisible(false)}
      >
        <p className="rewrite-hint">说明你希望怎么改（例如：按客户规模分组重排，语气更正式）。不超过 200 字。</p>
        <Textarea
          value={instruction}
          autosize={{ minRows: 4, maxRows: 8 }}
          maxlength={REWRITE_INSTRUCTION_LIMIT}
          onChange={(value) => setInstruction(value)}
          data-testid="rewrite-instruction"
          placeholder="输入改写要求，不超过 200 字"
        />
        <div className="rewrite-counter" data-testid="rewrite-counter">
          {instructionLength} / {REWRITE_INSTRUCTION_LIMIT}
        </div>
      </Dialog>

      <Dialog
        visible={versionVisible}
        header={`第 ${chapter.index} 章 · 历史版本对比`}
        width={1100}
        footer={false}
        onClose={() => setVersionVisible(false)}
      >
        <VersionCompare versions={chapter.versions} />
      </Dialog>
    </section>
  );
}
