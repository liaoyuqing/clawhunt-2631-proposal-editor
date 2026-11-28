import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { canRewrite } from "../src/domain/gating";
import { SCENARIO_REVIEW_PENDING } from "../src/api/mockData";
import { renderPage } from "./helpers";

const lockedChapter = SCENARIO_REVIEW_PENDING.chapters.find((chapter) => chapter.id === "ch-2");

describe("已锁定章节的「按要求重写」按钮（AC2）", () => {
  it("派生口径：locked 的 AI 章节 canRewrite=false，未锁定章节为 true", () => {
    expect(lockedChapter).toBeDefined();
    expect(canRewrite({ ...lockedChapter!, status: "locked" })).toBe(false);
    expect(canRewrite({ ...lockedChapter!, status: "generated" })).toBe(true);
    // 程序章节与人工章节本就不提供 AI 重写
    const program = SCENARIO_REVIEW_PENDING.chapters.find((chapter) => chapter.fillMode === "program")!;
    expect(canRewrite(program)).toBe(false);
    const manual = SCENARIO_REVIEW_PENDING.chapters.find((chapter) => chapter.fillMode === "manual")!;
    expect(canRewrite(manual)).toBe(false);
    // 生成中的章节也不能重写（避免覆盖进行中的生成）
    expect(canRewrite({ ...lockedChapter!, status: "generating" })).toBe(false);
  });

  it("组件测试：锁定章节后「按要求重写」禁用，解锁后恢复可用", async () => {
    const user = userEvent.setup();
    renderPage("review_pending");

    // 打开第 2 章（AI 章节）
    const item = await screen.findByTestId("chapter-item-ch-2");
    await user.click(item);

    const rewriteBtn = await screen.findByTestId("btn-rewrite");
    expect(rewriteBtn).not.toBeDisabledLike();

    // 锁定本章
    await user.click(screen.getByTestId("btn-lock"));
    expect(await screen.findByTitle("已锁定或当前章节不支持重写")).toBeDisabledLike();
    expect(screen.getByTestId("btn-rewrite")).toBeDisabledLike();
    expect(screen.getByTestId("btn-rewrite")).toHaveAttribute(
      "title",
      "已锁定或当前章节不支持重写"
    );

    // 锁定后编辑区也转为只读（contentEditable=false）
    const richtext = screen.getByTestId("richtext-input");
    expect(richtext).toHaveAttribute("contenteditable", "false");
    expect(richtext).toHaveAttribute("aria-readonly", "true");

    // 再点一次解锁，按钮恢复可用
    await user.click(screen.getByTestId("btn-lock"));
    expect(await screen.findByTestId("btn-rewrite")).not.toBeDisabledLike();
  });

  it("组件测试：切换章节时禁用态跟随章节状态（第 3 章为程序章节，重写禁用）", async () => {
    const user = userEvent.setup();
    renderPage("review_pending");
    await user.click(await screen.findByTestId("chapter-item-ch-3"));
    expect(await screen.findByTestId("btn-rewrite")).toBeDisabledLike();
    expect(within(screen.getByTestId("chapter-editor")).getByTestId("program-badge")).toBeInTheDocument();
  });
});
