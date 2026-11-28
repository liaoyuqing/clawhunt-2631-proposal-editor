import { describe, expect, it } from "vitest";
import { blocksToPlainText, hasForbiddenContent, sanitizeHtml, textToBlocks } from "../src/domain/richtext";

describe("富文本编辑器约束：只允许段落、列表、加粗", () => {
  it("段落与列表可往返转换", () => {
    const blocks = textToBlocks("第一段正文。\n- 列表项一\n- 列表项二\n1. 有序项");
    expect(blocks.map((block) => block.kind)).toEqual(["paragraph", "bullets", "bullets"]);
    expect(blocksToPlainText(blocks)).toBe("第一段正文。\n- 列表项一\n- 列表项二\n1. 有序项");
  });

  it("加粗用 ** 标记往返", () => {
    const blocks = textToBlocks("这是 **加粗** 片段");
    const paragraph = blocks[0];
    expect(paragraph.kind).toBe("paragraph");
    if (paragraph.kind === "paragraph") {
      expect(paragraph.runs).toEqual([{ text: "这是 " }, { text: "加粗", bold: true }, { text: " 片段" }]);
    }
    expect(blocksToPlainText(blocks)).toBe("这是 **加粗** 片段");
  });

  it("粘贴的表格与图片被剥离，只留文本（不允许插入表格与图片）", () => {
    const html =
      '<p>第一段</p><table><tr><td>报价</td><td>1000</td></tr></table><img src="qrcode.png" /><p>第二段 <strong>加粗</strong></p>';
    const blocks = sanitizeHtml(html);
    const text = blocksToPlainText(blocks);
    expect(text).not.toContain("<table");
    expect(text).not.toContain("<img");
    expect(text).toContain("第一段");
    expect(text).toContain("第二段");
    expect(text).toContain("**加粗**");
    expect(hasForbiddenContent(blocks)).toBe(false);
    // 类型层面就只有段落与列表两种块，表格 / 图片没有对应类型，不可能被保存
    expect(blocks.every((block) => block.kind === "paragraph" || block.kind === "bullets")).toBe(true);
  });

  it("script / style / iframe 等内容被清除", () => {
    const html = '<p>保留</p><script>alert(1)</script><style>p{color:red}</style><iframe src="//evil"></iframe>';
    const text = blocksToPlainText(sanitizeHtml(html));
    expect(text.trim()).toBe("保留");
  });
});
