/**
 * 富文本读写：只允许段落、列表、加粗。
 * 表格、图片、链接、颜色等一律在解析阶段丢弃，不进入模型，因此无法被保存或渲染。
 */
import type { InlineRun, RichBlock } from "./types";

let seq = 0;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}-${seq}`;
}

/** 纯文本 -> 段落块（编辑区把 textarea 内容转成模型） */
export function textToBlocks(text: string): RichBlock[] {
  const lines = text.split(/\r?\n/);
  const blocks: RichBlock[] = [];
  let bullets: { ordered: boolean; items: InlineRun[][] } | null = null;

  const flush = (): void => {
    if (bullets && bullets.items.length > 0) {
      blocks.push({
        id: nextId("blk"),
        kind: "bullets",
        ordered: bullets.ordered,
        items: bullets.items
      });
    }
    bullets = null;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length === 0) {
      flush();
      continue;
    }
    const bulletMatch = /^[-*·]\s+(.*)$/.exec(trimmed);
    const orderedMatch = /^(\d+)[.、)]\s+(.*)$/.exec(trimmed);
    if (bulletMatch) {
      if (!bullets || bullets.ordered) {
        flush();
        bullets = { ordered: false, items: [] };
      }
      bullets.items.push(parseInline(bulletMatch[1]));
      continue;
    }
    if (orderedMatch) {
      if (!bullets || !bullets.ordered) {
        flush();
        bullets = { ordered: true, items: [] };
      }
      bullets.items.push(parseInline(orderedMatch[2]));
      continue;
    }
    flush();
    blocks.push({ id: nextId("blk"), kind: "paragraph", runs: parseInline(trimmed) });
  }
  flush();
  return blocks;
}

/** 行内 **加粗** 解析，其余标记按字面保留 */
export function parseInline(text: string): InlineRun[] {
  const runs: InlineRun[] = [];
  const pattern = /\*\*([^*]+)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = pattern.exec(text);
  while (match !== null) {
    if (match.index > lastIndex) {
      runs.push({ text: text.slice(lastIndex, match.index) });
    }
    runs.push({ text: match[1], bold: true });
    lastIndex = match.index + match[0].length;
    match = pattern.exec(text);
  }
  if (lastIndex < text.length) {
    runs.push({ text: text.slice(lastIndex) });
  }
  if (runs.length === 0) runs.push({ text: "" });
  return runs;
}

/** 模型 -> 可编辑纯文本（加粗用 ** ** 表示），用于编辑区回填 */
export function blocksToPlainText(blocks: RichBlock[]): string {
  const lines: string[] = [];
  for (const block of blocks) {
    if (block.kind === "paragraph") {
      lines.push(renderRuns(block.runs));
      continue;
    }
    block.items.forEach((item, index) => {
      lines.push((block.ordered ? `${index + 1}. ` : "- ") + renderRuns(item));
    });
  }
  return lines.join("\n");
}

export function renderRuns(runs: InlineRun[]): string {
  return runs.map((run) => (run.bold ? `**${run.text}**` : run.text)).join("");
}

/**
 * 白名单清洗：把任意 HTML 归约成「段落 / 列表 / 加粗」。
 * 这是「不允许插入表格与图片」的技术落点——粘贴带表格或图片的内容会被剥掉标签只留文本。
 */
export function sanitizeHtml(html: string): RichBlock[] {
  const withoutDangerous = html
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(img|table|thead|tbody|tfoot|tr|td|th|iframe|video|audio|svg|canvas)[^>]*>/gi, "")
    .replace(/<\s*\/\s*(img|table|thead|tbody|tfoot|tr|td|th|iframe|video|audio|svg|canvas)\s*>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\s*\/\s*(p|div|li|h[1-6])\s*>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "- ")
    .replace(/<\s*(strong|b)[^>]*>/gi, "**")
    .replace(/<\s*\/\s*(strong|b)\s*>/gi, "**")
    .replace(/<[^>]+>/g, "");

  const decoded = withoutDangerous
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');

  return textToBlocks(decoded);
}

/** 编辑区是否包含被禁止的元素（表格 / 图片），用于提示与测试 */
export function hasForbiddenContent(blocks: RichBlock[]): boolean {
  return blocks.some((block) => {
    const kind = (block as { kind: string }).kind;
    return kind === "table" || kind === "image";
  });
}

/** 模型 -> 受控 HTML（只生成 p / ul / ol / li / strong），用于富文本编辑区回填 */
export function blocksToHtml(blocks: RichBlock[]): string {
  const escape = (text: string): string =>
    text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const runsHtml = (runs: InlineRun[]): string =>
    runs
      .map((run) => (run.bold ? "<strong>" + escape(run.text) + "</strong>" : escape(run.text)))
      .join("");

  return blocks
    .map((block) => {
      if (block.kind === "paragraph") {
        return "<p>" + runsHtml(block.runs) + "</p>";
      }
      const tag = block.ordered ? "ol" : "ul";
      const items = block.items.map((item) => "<li>" + runsHtml(item) + "</li>").join("");
      return "<" + tag + ">" + items + "</" + tag + ">";
    })
    .join("");
}
