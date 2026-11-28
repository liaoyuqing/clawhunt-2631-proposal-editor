/**
 * 接口层：默认走内存 mock，页面只依赖这里导出的 ProposalApi 接口。
 * 对接真实后端时实现同一个接口替换 createMockProposalApi 即可（对接点见 README）。
 */
import type {
  Chapter,
  ChapterVersion,
  ClaimCheck,
  ProposalDoc,
  ProposalStatus,
  RichBlock
} from "../domain/types";
import { ALL_SCENARIOS } from "./mockData";

export interface RewriteRequest {
  chapterId: string;
  instruction: string;
}

export interface ProposalApi {
  listScenarioIds(): string[];
  loadProposal(id: string): Promise<ProposalDoc>;
  rewriteChapter(id: string, request: RewriteRequest): Promise<Chapter>;
  retryChapter(id: string, chapterId: string): Promise<Chapter>;
  toggleLock(id: string, chapterId: string): Promise<Chapter>;
  saveChapterBlocks(id: string, chapterId: string, blocks: RichBlock[]): Promise<Chapter>;
  setClaimVerified(id: string, chapterId: string, claimId: string, verified: boolean): Promise<ClaimCheck[]>;
  removeClaim(id: string, chapterId: string, claimId: string): Promise<ClaimCheck[]>;
  submitReview(id: string): Promise<{ status: ProposalStatus; submittedAt: string }>;
}

/** 深拷贝，保证测试之间互不污染 */
function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

const REWRITE_SUFFIX = "\n（已按改写要求调整表述与排序，数据口径未变。）";

export function createMockProposalApi(options: { latencyMs?: number } = {}): ProposalApi {
  const latency = options.latencyMs ?? 0;
  const store = new Map<string, ProposalDoc>();
  for (const scenario of ALL_SCENARIOS) {
    store.set(scenario.id, clone(scenario));
  }

  const wait = async (): Promise<void> => {
    if (latency > 0) {
      await new Promise((resolve) => setTimeout(resolve, latency));
    }
  };

  const mustGet = (id: string): ProposalDoc => {
    const doc = store.get(id);
    if (!doc) throw new Error(`未找到方案 ${id}`);
    return doc;
  };

  const mustChapter = (doc: ProposalDoc, chapterId: string): Chapter => {
    const target = doc.chapters.find((item) => item.id === chapterId);
    if (!target) throw new Error(`未找到章节 ${chapterId}`);
    return target;
  };

  const pushVersion = (chapter: Chapter, blocks: RichBlock[], createdBy: string): void => {
    const version: ChapterVersion = {
      id: `${chapter.id}-v${chapter.versions.length + 1}`,
      label: `v${chapter.versions.length + 1} 当前`,
      createdAt: new Date().toISOString().slice(0, 16).replace("T", " "),
      createdBy,
      blocks: clone(blocks)
    };
    chapter.versions = [...chapter.versions, version];
  };

  return {
    listScenarioIds() {
      return Array.from(store.keys());
    },

    async loadProposal(id) {
      await wait();
      return clone(mustGet(id));
    },

    async rewriteChapter(id, request) {
      await wait();
      const doc = mustGet(id);
      const chapter = mustChapter(doc, request.chapterId);
      if (chapter.status === "locked") {
        throw new Error("章节已锁定，需先解锁才能重写");
      }
      const text = chapter.blocks
        .map((block) =>
          block.kind === "paragraph"
            ? block.runs.map((run) => run.text).join("")
            : block.items.map((item) => item.map((run) => run.text).join("")).join("；")
        )
        .join("\n");
      const paraphrased = text.replace(/实行/g, "采用").replace(/目标/g, "阶段目标");
      const nextBlocks: RichBlock[] = [
        { id: `${chapter.id}-rewrite-${Date.now()}`, kind: "paragraph", runs: [{ text: paraphrased + REWRITE_SUFFIX }] }
      ];
      pushVersion(chapter, nextBlocks, "方案助手");
      chapter.blocks = nextBlocks;
      chapter.status = "generated";
      chapter.failureMessage = undefined;
      doc.updatedAt = new Date().toISOString().slice(0, 16).replace("T", " ");
      return clone(chapter);
    },

    async retryChapter(id, chapterId) {
      await wait();
      const doc = mustGet(id);
      const chapter = mustChapter(doc, chapterId);
      const recovered: RichBlock[] = [
        {
          id: `${chapter.id}-retry-${Date.now()}`,
          kind: "paragraph",
          runs: [{ text: `已重新生成第 ${chapter.index} 章：${chapter.title}。本章内容基于最新素材重算，待核实条目需重新确认。` }]
        }
      ];
      pushVersion(chapter, recovered, "方案助手");
      chapter.blocks = recovered;
      chapter.status = "generated";
      chapter.failureMessage = undefined;
      if (chapter.claims.length === 0) {
        chapter.claims = [
          { id: `${chapter.id}-claim-retry`, text: `第 ${chapter.index} 章引用数据需核实`, verified: false }
        ];
      }
      doc.updatedAt = new Date().toISOString().slice(0, 16).replace("T", " ");
      return clone(chapter);
    },

    async toggleLock(id, chapterId) {
      await wait();
      const doc = mustGet(id);
      const chapter = mustChapter(doc, chapterId);
      chapter.status = chapter.status === "locked" ? "generated" : "locked";
      doc.updatedAt = new Date().toISOString().slice(0, 16).replace("T", " ");
      return clone(chapter);
    },

    async saveChapterBlocks(id, chapterId, blocks) {
      await wait();
      const doc = mustGet(id);
      const chapter = mustChapter(doc, chapterId);
      if (chapter.status === "locked") {
        throw new Error("章节已锁定，需先解锁才能编辑");
      }
      pushVersion(chapter, blocks, "招商业务员 甲");
      chapter.blocks = clone(blocks);
      return clone(chapter);
    },

    async setClaimVerified(id, chapterId, claimId, verified) {
      await wait();
      const doc = mustGet(id);
      const chapter = mustChapter(doc, chapterId);
      chapter.claims = chapter.claims.map((claim) => (claim.id === claimId ? { ...claim, verified } : claim));
      return clone(chapter.claims);
    },

    async removeClaim(id, chapterId, claimId) {
      await wait();
      const doc = mustGet(id);
      const chapter = mustChapter(doc, chapterId);
      chapter.claims = chapter.claims.filter((claim) => claim.id !== claimId);
      return clone(chapter.claims);
    },

    async submitReview(id) {
      await wait();
      const doc = mustGet(id);
      const submittedAt = new Date().toISOString();
      doc.status = "review_pending";
      doc.reviewNote = `已于 ${submittedAt.slice(0, 16).replace("T", " ")} 提交复核。`;
      return { status: doc.status, submittedAt };
    }
  };
}

/** 演示环境默认实例：延迟为 0，截图与测试都稳定 */
export const mockProposalApi = createMockProposalApi();
