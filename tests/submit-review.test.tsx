import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { evaluateSubmitGate, countUnverified } from "../src/domain/gating";
import { SCENARIO_APPROVED, SCENARIO_PARTIAL_FAILED, SCENARIO_REVIEW_PENDING } from "../src/api/mockData";
import { renderPage } from "./helpers";

describe("「提交复核」禁用与剩余未核实数量（AC3）", () => {
  it("派生口径：仍有未核实条目时 gate.enabled=false 且给出剩余数量", () => {
    const gate = evaluateSubmitGate(SCENARIO_REVIEW_PENDING);
    expect(gate.unverifiedCount).toBe(7);
    expect(gate.enabled).toBe(false);
    expect(gate.reason).toContain("仍有 7 条待核实");
    expect(countUnverified(SCENARIO_REVIEW_PENDING)).toBe(7);
  });

  it("派生口径：必填人工章节为空时同样禁用，并点出章节名", () => {
    const doc = {
      ...SCENARIO_APPROVED,
      status: "approved" as const,
      chapters: SCENARIO_APPROVED.chapters.map((chapter) =>
        chapter.id === "ch-8" ? { ...chapter, blocks: [] } : chapter
      )
    };
    const gate = evaluateSubmitGate({ ...doc, status: "review_pending" });
    expect(gate.missingManual).toEqual(["团队与案例"]);
    expect(gate.enabled).toBe(false);
    expect(gate.reason).toContain("必填章节待填写：团队与案例");
  });

  it("组件测试：待复核状态下按钮禁用，顶部与提示都显示剩余 7 条", async () => {
    renderPage("review_pending");

    const submit = await screen.findByTestId("btn-submit-review");
    expect(submit).toBeDisabledLike();
    expect(screen.getByTestId("unverified-count")).toHaveTextContent("未核实条目 7 条");
    expect(screen.getByTestId("submit-hint")).toHaveTextContent("仍有 7 条待核实");
  });

  it("组件测试：逐条勾选后剩余数量递减，全部核实后按钮解禁并可提交", async () => {
    const user = userEvent.setup();
    renderPage("review_pending");

    expect(await screen.findByTestId("btn-submit-review")).toBeDisabledLike();

    // 逐章把所有未核实条目勾上（列表顺序与页面一致，切章后重新查询）
    const pending = [
      ["ch-1", ["claim-1-1", "claim-1-2"]],
      ["ch-2", ["claim-2-2"]],
      ["ch-4", ["claim-4-1"]],
      ["ch-5", ["claim-5-1", "claim-5-2"]],
      ["ch-9", ["claim-9-1"]]
    ] as const;

    let remaining = 7;
    for (const [chapterId, claimIds] of pending) {
      await user.click(await screen.findByTestId(`chapter-item-${chapterId}`));
      for (const claimId of claimIds) {
        await user.click(await screen.findByTestId(`claim-verify-${claimId}`));
        remaining -= 1;
        expect(screen.getByTestId("unverified-count")).toHaveTextContent(`未核实条目 ${remaining} 条`);
      }
    }

    expect(remaining).toBe(0);
    expect(screen.getByTestId("btn-submit-review")).not.toBeDisabledLike();
    expect(screen.getByTestId("submit-hint")).toHaveTextContent("已满足提交条件");
  });

  it("组件测试：删除表述同样会减少未核实条目", async () => {
    const user = userEvent.setup();
    renderPage("review_pending");

    await user.click(await screen.findByTestId("chapter-item-ch-1"));
    await user.click(await screen.findByTestId("claim-remove-claim-1-1"));
    expect(screen.getByTestId("unverified-count")).toHaveTextContent("未核实条目 6 条");
  });

  it("组件测试：部分失败状态下失败章节只统计自身未核实条目，不出现在总数里", () => {
    // 失败章节 blocks 为空、claims 为空，因此总数与待复核状态一致
    expect(countUnverified(SCENARIO_PARTIAL_FAILED)).toBe(
      SCENARIO_PARTIAL_FAILED.chapters.reduce((sum, chapter) => sum + chapter.claims.filter((c) => !c.verified).length, 0)
    );
  });
});
