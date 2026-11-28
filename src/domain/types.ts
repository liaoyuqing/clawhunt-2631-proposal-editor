/**
 * 招商方案书编辑页的数据模型（全部为虚构演示数据）。
 * 与后端对接时保持这些字段名不变，接口层替换 src/api/mockProposalApi.ts 即可。
 */

/** 章节填充方式：AI 生成 / 程序生成 / 固定文案 / 人工填写 */
export type FillMode = "ai" | "program" | "fixed" | "manual";

/** 章节状态。generating 是临时态，failed 表示该章生成失败需要单独重试 */
export type ChapterStatus =
  | "generating"
  | "generated"
  | "failed"
  | "locked"
  | "pending_fill";

/** 整份方案的复核状态 */
export type ProposalStatus =
  | "draft"
  | "partial_failed"
  | "review_pending"
  | "approved";

/** 富文本内联片段：只允许加粗，其余样式一律丢弃 */
export interface InlineRun {
  text: string;
  bold?: boolean;
}

/** 富文本块：段落 或 列表（有序 / 无序）。表格与图片不在模型内，因此不可能被保存 */
export type RichBlock =
  | { id: string; kind: "paragraph"; runs: InlineRun[] }
  | { id: string; kind: "bullets"; ordered: boolean; items: InlineRun[][] };

/** 被引用的素材（来源卡片） */
export interface CitedRef {
  id: string;
  /** 素材标题，点击卡片在抽屉里查看原文 */
  title: string;
  sourceType: "knowledge" | "crm" | "policy" | "material";
  /** 素材原文（演示用短文本） */
  excerpt: string;
  updatedAt: string;
}

/** 待核实条目：每条必须勾选「已核实」或被删除 */
export interface ClaimCheck {
  id: string;
  text: string;
  verified: boolean;
}

/** 章节历史版本 */
export interface ChapterVersion {
  id: string;
  label: string;
  createdAt: string;
  createdBy: string;
  blocks: RichBlock[];
}

export interface Chapter {
  id: string;
  /** 章节序号 1..9，第 7 章固定为报价表 */
  index: number;
  title: string;
  fillMode: FillMode;
  status: ChapterStatus;
  /** 是否必填的人工章节（未填写时禁止提交复核） */
  requiredManual?: boolean;
  blocks: RichBlock[];
  citedRefs: CitedRef[];
  claims: ClaimCheck[];
  versions: ChapterVersion[];
  /** 生成失败时的错误说明，用于失败章节的单独重试 */
  failureMessage?: string;
  /** 第 7 章报价单是否已审批；未审批时表格位置显示占位 */
  quoteApproved?: boolean;
}

export interface ProposalDoc {
  id: string;
  title: string;
  /** 会员空间项目代号，演示数据 */
  projectName: string;
  status: ProposalStatus;
  updatedAt: string;
  chapters: Chapter[];
  /** 复核流程产生的备注，用于顶部说明 */
  reviewNote?: string;
}

/** 提交复核按钮的可用性判定结果 */
export interface SubmitGate {
  enabled: boolean;
  /** 未核实条目总数 */
  unverifiedCount: number;
  /** 未填写的必填人工章节标题 */
  missingManual: string[];
  /** 面向用户的禁用原因 */
  reason: string;
}
