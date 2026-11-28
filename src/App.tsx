import { useState } from "react";
import type { ProposalStatus } from "./domain/types";
import ProposalEditorPage from "./pages/ProposalEditorPage";
import { SCENARIOS } from "./api/mockData";

/**
 * 演示入口：顶部「演示状态」切换 4 种页面状态，
 * 真实路由 /workbench/proposals/:id 由工作台框架（S2-WB）注入 proposalId。
 */
export default function App(): JSX.Element {
  const [scenario, setScenario] = useState<ProposalStatus>("partial_failed");
  return (
    <ProposalEditorPage
      proposalId={SCENARIOS[scenario]}
      onScenarioChange={setScenario}
    />
  );
}
