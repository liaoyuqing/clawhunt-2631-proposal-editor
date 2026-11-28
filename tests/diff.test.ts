import { describe, expect, it } from "vitest";
import { compareBlocks, compareTexts, diffChars, blocksToText } from "../src/domain/diff";
import { textToBlocks } from "../src/domain/richtext";

// 两段虚构文本：右侧改了目标数字、新增一句抓手、删掉旧的一句承诺
const BEFORE =
  "本方案面向园区型会员空间的招商工作，年度目标为新增签约会员 45 家。\n- 抓手：空间服务标准化\n- 承诺：免费提供全年 12 场活动";
const AFTER =
  "本方案面向园区型会员空间的招商工作，年度目标为新增签约会员 60 家。\n- 抓手：产业资源对接 + 政策申报辅导\n- 承诺：免费提供全年 6 场活动\n- 补充：按季度回访续约意向";

describe("版本对比 · 字符级 diff（AC4）", () => {
  it("把改动识别为一段删除与一段新增，并保留共同前缀", () => {
    const result = compareTexts(BEFORE, AFTER);
    const deleted = result.ops.filter((op) => op.type === "delete").map((op) => op.text);
    const inserted = result.ops.filter((op) => op.type === "insert").map((op) => op.text);

    // 共同前缀必须原样保留为 equal 片段
    expect(result.ops[0].type).toBe("equal");
    expect(result.ops[0].text.startsWith("本方案面向园区型会员空间的招商工作，年度目标为新增签约会员 ")).toBe(true);

    // 45 家 -> 60 家：删掉两字符「45」，插入两字符「60」
    expect(deleted.join("")).toContain("45");
    expect(inserted.join("")).toContain("60");
    expect(deleted.join("")).not.toContain("60");
    expect(inserted.join("")).not.toContain("45");

    // 新增的补充句只出现在 insert 里
    expect(inserted.join("")).toContain("按季度回访续约意向");
    // 「12 场活动」改成「6 场活动」：字符级 diff 里共同后缀「 场活动」保持 equal，
    // 只有数字部分 12 → 6 被标为删除 / 新增，这正是左绿右红的渲染依据
    expect(deleted.join("")).toContain("12");
    expect(inserted.join("")).toContain("6");
    expect(inserted.join("")).not.toContain("12");
    expect(result.ops.filter((op) => op.type === "equal").map((op) => op.text).join("")).toContain(" 场活动");
  });

  it("统计的新增/删除字数与片段长度一致，且三段之和等于一次拼接能还原的字符数", () => {
    const result = compareTexts(BEFORE, AFTER);
    const deletedText = result.ops.filter((op) => op.type === "delete").map((op) => op.text).join("");
    const insertedText = result.ops.filter((op) => op.type === "insert").map((op) => op.text).join("");

    expect(result.stats.removedChars).toBe(Array.from(deletedText).length);
    expect(result.stats.addedChars).toBe(Array.from(insertedText).length);
    expect(result.stats.addedChars).toBeGreaterThan(0);
    expect(result.stats.removedChars).toBeGreaterThan(0);

    // 左栏 = equal + delete，应能还原 before；右栏 = equal + insert，应能还原 after
    const leftText = result.left.map((op) => op.text).join("");
    const rightText = result.right.map((op) => op.text).join("");
    expect(leftText).toBe(BEFORE);
    expect(rightText).toBe(AFTER);
  });

  it("左栏只标删除、右栏只标新增（供 UI 用不同底色渲染）", () => {
    const result = compareTexts(BEFORE, AFTER);
    expect(result.left.some((op) => op.type === "delete")).toBe(true);
    expect(result.left.some((op) => op.type === "insert")).toBe(false);
    expect(result.right.some((op) => op.type === "insert")).toBe(true);
    expect(result.right.some((op) => op.type === "delete")).toBe(false);
  });

  it("完全相同的两段文本只产生 equal 片段，新增与删除均为 0", () => {
    const result = compareTexts(BEFORE, BEFORE);
    expect(result.ops.every((op) => op.type === "equal")).toBe(true);
    expect(compareTexts(BEFORE, BEFORE).stats).toEqual({
      addedChars: 0,
      removedChars: 0,
      equalChars: Array.from(BEFORE).length
    });
  });

  it("空文本与有文本之间是纯新增或纯删除", () => {
    expect(diffChars("", "新增一段")).toEqual([{ type: "insert", text: "新增一段" }]);
    expect(diffChars("删除一段", "")).toEqual([{ type: "delete", text: "删除一段" }]);
  });

  it("比较章节块数组时按纯文本口径进行（列表带 - 前缀）", () => {
    const beforeBlocks = textToBlocks("定位为场地运营方。\n- 客群：中小企业");
    const afterBlocks = textToBlocks("定位为产业资源连接平台。\n- 客群：科技型中小企业");
    expect(blocksToText(beforeBlocks)).toBe("定位为场地运营方。\n- 客群：中小企业");

    const result = compareBlocks(beforeBlocks, afterBlocks);
    expect(result.stats.addedChars).toBeGreaterThan(0);
    expect(result.stats.removedChars).toBeGreaterThan(0);
    expect(result.right.map((op) => op.text).join("")).toBe(blocksToText(afterBlocks));
  });
});
