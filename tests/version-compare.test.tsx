import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import VersionCompare from "../src/components/VersionCompare";
import { textToBlocks } from "../src/domain/richtext";
import type { ChapterVersion } from "../src/domain/types";

const OLD_TEXT = "本方案面向园区型会员空间的招商工作，年度目标为新增签约会员 45 家。\n- 抓手：空间服务标准化";
const NEW_TEXT =
  "本方案面向园区型会员空间的招商工作，年度目标为新增签约会员 60 家。\n- 抓手：产业资源对接 + 政策申报辅导";

const versions: ChapterVersion[] = [
  { id: "v1", label: "v1 初稿", createdAt: "2026-11-20 10:12", createdBy: "方案助手", blocks: textToBlocks(OLD_TEXT) },
  { id: "v2", label: "v2 当前", createdAt: "2026-11-26 16:40", createdBy: "招商业务员 甲", blocks: textToBlocks(NEW_TEXT) }
];

describe("版本对比组件（AC4 的界面层）", () => {
  it("左栏渲染删除片段、右栏渲染新增片段，并给出三段统计", () => {
    render(<VersionCompare versions={versions} />);

    const left = screen.getByTestId("vc-left");
    const right = screen.getByTestId("vc-right");

    expect(left.querySelectorAll("[data-diff='delete']").length).toBeGreaterThan(0);
    expect(left.querySelectorAll("[data-diff='insert']").length).toBe(0);
    expect(right.querySelectorAll("[data-diff='insert']").length).toBeGreaterThan(0);
    expect(right.querySelectorAll("[data-diff='delete']").length).toBe(0);

    const deletedText = Array.from(left.querySelectorAll("[data-diff='delete']"))
      .map((node) => node.textContent ?? "")
      .join("");
    const insertedText = Array.from(right.querySelectorAll("[data-diff='insert']"))
      .map((node) => node.textContent ?? "")
      .join("");
    expect(deletedText).toContain("45");
    expect(insertedText).toContain("60");

    const stats = screen.getByTestId("version-compare-stats");
    expect(within(stats).getAllByText(/新增/).length).toBe(1);
    expect(within(stats).getAllByText(/删除/).length).toBe(1);
    expect(within(stats).getAllByText(/未变/).length).toBe(1);
  });

  it("左栏完整保留旧文本、右栏完整保留新文本（含未改动的公共部分）", () => {
    render(<VersionCompare versions={versions} />);
    expect(screen.getByTestId("vc-left").textContent).toBe(OLD_TEXT);
    expect(screen.getByTestId("vc-right").textContent).toBe(NEW_TEXT);
  });

  it("把右版本切到 v1 后左右一致，新增与删除都归零", async () => {
    const user = userEvent.setup();
    render(<VersionCompare versions={versions} />);

    const rightGroup = screen.getByTestId("vc-right-select");
    await user.click(within(rightGroup).getByText("v1 初稿"));

    expect(screen.getByTestId("vc-left").textContent).toBe(OLD_TEXT);
    expect(screen.getByTestId("vc-right").textContent).toBe(OLD_TEXT);
    const stats = screen.getByTestId("version-compare-stats");
    expect(stats.textContent).toContain("新增 0 字");
    expect(stats.textContent).toContain("删除 0 字");
  });

  it("只有一个版本时给出提示而不是空白对比区", () => {
    render(<VersionCompare versions={[versions[0]]} />);
    expect(screen.getByTestId("version-compare-empty")).toBeInTheDocument();
    expect(screen.queryByTestId("version-compare")).toBeNull();
  });
});
