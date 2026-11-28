/**
 * 字符级差异（LCS），用于「查看历史版本」的左右对比。
 * 只依赖纯函数，不碰 DOM，便于单元测试。
 */
import type { RichBlock } from "./types";

export type DiffType = "equal" | "insert" | "delete";

export interface DiffOp {
  type: DiffType;
  text: string;
}

export interface DiffStats {
  addedChars: number;
  removedChars: number;
  equalChars: number;
}

/** 把富文本块摊平成可比较的纯文本，列表项带前缀，块之间用换行分隔 */
export function blocksToText(blocks: RichBlock[]): string {
  return blocks
    .map((block) => {
      if (block.kind === "paragraph") {
        return block.runs.map((run) => run.text).join("");
      }
      return block.items
        .map((item, itemIndex) => {
          const prefix = block.ordered ? `${itemIndex + 1}. ` : "- ";
          return prefix + item.map((run) => run.text).join("");
        })
        .join("\n");
    })
    .join("\n");
}

/** 合并相邻同类型片段，避免输出碎成一字符一条 */
function pushOp(ops: DiffOp[], type: DiffType, text: string): void {
  if (text.length === 0) return;
  const last = ops[ops.length - 1];
  if (last && last.type === type) {
    last.text += text;
    return;
  }
  ops.push({ type, text });
}

/**
 * 字符级 diff。使用长度 (m+1)*(n+1) 的 Uint32 表求最长公共子序列长度，
 * 再回溯产生 equal / delete / insert 片段。输入规模按章节正文计（上限 5000 字符）。
 */
export function diffChars(before: string, after: string): DiffOp[] {
  const a = Array.from(before);
  const b = Array.from(after);
  const m = a.length;
  const n = b.length;
  const width = n + 1;
  const table = new Uint32Array((m + 1) * width);

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      table[i * width + j] =
        a[i] === b[j]
          ? table[(i + 1) * width + j + 1] + 1
          : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }

  const ops: DiffOp[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      pushOp(ops, "equal", a[i]);
      i += 1;
      j += 1;
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
      pushOp(ops, "delete", a[i]);
      i += 1;
    } else {
      pushOp(ops, "insert", b[j]);
      j += 1;
    }
  }
  while (i < m) {
    pushOp(ops, "delete", a[i]);
    i += 1;
  }
  while (j < n) {
    pushOp(ops, "insert", b[j]);
    j += 1;
  }
  return ops;
}

export function summarizeDiff(ops: DiffOp[]): DiffStats {
  return ops.reduce<DiffStats>(
    (acc, op) => {
      if (op.type === "insert") acc.addedChars += op.text.length;
      else if (op.type === "delete") acc.removedChars += op.text.length;
      else acc.equalChars += op.text.length;
      return acc;
    },
    { addedChars: 0, removedChars: 0, equalChars: 0 }
  );
}

/** 左栏展示 equal + delete，右栏展示 equal + insert */
export function splitForColumns(ops: DiffOp[]): {
  left: DiffOp[];
  right: DiffOp[];
} {
  const left: DiffOp[] = [];
  const right: DiffOp[] = [];
  for (const op of ops) {
    if (op.type === "equal") {
      pushOp(left, "equal", op.text);
      pushOp(right, "equal", op.text);
    } else if (op.type === "delete") {
      pushOp(left, "delete", op.text);
    } else {
      pushOp(right, "insert", op.text);
    }
  }
  return { left, right };
}

export interface TextPairDiff {
  ops: DiffOp[];
  stats: DiffStats;
  left: DiffOp[];
  right: DiffOp[];
}

/** 两段文本（通常来自两个历史版本）的完整对比结果 */
export function compareTexts(before: string, after: string): TextPairDiff {
  const ops = diffChars(before, after);
  const columns = splitForColumns(ops);
  return { ops, stats: summarizeDiff(ops), left: columns.left, right: columns.right };
}

/** 两个版本块数组的对比结果 */
export function compareBlocks(before: RichBlock[], after: RichBlock[]): TextPairDiff {
  return compareTexts(blocksToText(before), blocksToText(after));
}
