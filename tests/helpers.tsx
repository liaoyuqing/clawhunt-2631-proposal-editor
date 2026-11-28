import { render } from "@testing-library/react";
import ProposalEditorPage from "../src/pages/ProposalEditorPage";
import { SCENARIOS } from "../src/api/mockData";
import { createMockProposalApi } from "../src/api/mockProposalApi";
import type { ProposalStatus } from "../src/domain/types";

/** 渲染指定演示状态的页面，返回 api 便于断言调用次数 */
export function renderPage(status: ProposalStatus) {
  const api = createMockProposalApi();
  const utils = render(<ProposalEditorPage proposalId={SCENARIOS[status]} api={api} />);
  return { api, ...utils };
}
