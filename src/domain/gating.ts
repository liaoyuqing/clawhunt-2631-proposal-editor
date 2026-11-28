/**
 * 派生判定集中在这里，页面只消费结果，便于组件测试直接断言口径。
 */
import type { Chapter, ProposalDoc, SubmitGate } from "./types";

/** 未核实条目总数 */
export function countUnverified(doc: ProposalDoc): number {
  return doc.chapters
    .filter((chapter) => chapter.fillMode !== "program")
    .reduce((sum, chapter) => sum + chapter.claims.filter((claim) => !claim.verified).length, 0);
}

/** 必填人工章节中仍未填写的标题 */
export function missingRequiredManual(doc: ProposalDoc): string[] {
  return doc.chapters
    .filter((chapter) => chapter.requiredManual === true)
    .filter((chapter) => chapter.blocks.length === 0 || chapter.blocks.every(isBlankBlock))
    .map((chapter) => chapter.title);
}

function isBlankBlock(block: Chapter["blocks"][number]): boolean {
  if (block.kind === "paragraph") {
    return block.runs.every((run) => run.text.trim().length === 0);
  }
  return block.items.every((item) => item.every((run) => run.text.trim().length === 0));
}

/**
 * 「提交复核」是否可用：仍有未核实条目、或必填人工章节未填写时禁用。
 * 禁用时把剩余数量与原因一并返回，供按钮文案直接展示。
 */
export function evaluateSubmitGate(doc: ProposalDoc): SubmitGate {
  const unverifiedCount = countUnverified(doc);
  const missingManual = missingRequiredManual(doc);
  const blockers: string[] = [];
  if (doc.status === "approved") blockers.push("方案已通过复核");
  if (unverifiedCount > 0) blockers.push(`仍有 ${unverifiedCount} 条待核实`);
  if (missingManual.length > 0) blockers.push(`必填章节待填写：${missingManual.join("、")}`);
  const enabled = blockers.length === 0;
  return {
    enabled,
    unverifiedCount,
    missingManual,
    reason: enabled ? "可以提交复核" : blockers.join("；")
  };
}

/**
 * 「按要求重写」是否可用：已锁定章节禁用；生成中的章节禁用；
 * 人工章节本身就由人填写，不提供重写；报价表（第 7 章，程序章节）同理只读。
 */
export function canRewrite(chapter: Chapter): boolean {
  if (chapter.status === "locked") return false;
  if (chapter.status === "generating") return false;
  if (chapter.fillMode === "program") return false;
  if (chapter.fillMode === "manual") return false;
  return true;
}

/** 「锁定本章」是否可用：只读章节不参与锁定，已锁定则只能解锁 */
export function canLock(chapter: Chapter): boolean {
  return chapter.fillMode === "ai" && (chapter.status === "generated" || chapter.status === "locked");
}

/** 重写要求的字数上限（需求：不超过 200 字） */
export const REWRITE_INSTRUCTION_LIMIT = 200;

/** 重写要求是否合法：非空且不超过 200 字 */
export function isValidRewriteInstruction(input: string): boolean {
  const trimmed = input.trim();
  return trimmed.length > 0 && Array.from(trimmed).length <= REWRITE_INSTRUCTION_LIMIT;
}

/** 章节列表里展示的状态标签文案 */
export function statusLabel(chapter: Chapter): string {
  switch (chapter.status) {
    case "generating":
      return "生成中";
    case "generated":
      return "已生成";
    case "failed":
      return "失败";
    case "locked":
      return "已锁定";
    case "pending_fill":
      return "待填写";
    default:
      return "未知";
  }
}

/** 填充方式图标对应的文案 */
export const FILL_MODE_LABEL: Record<Chapter["fillMode"], string> = {
  ai: "AI",
  program: "程序",
  fixed: "固定",
  manual: "人工"
};
