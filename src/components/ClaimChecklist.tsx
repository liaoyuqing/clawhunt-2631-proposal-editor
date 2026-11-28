import { Button, Checkbox, Empty, Space } from "tdesign-react";
import type { ClaimCheck } from "../domain/types";

export interface ClaimChecklistProps {
  claims: ClaimCheck[];
  disabled?: boolean;
  onVerify: (claimId: string, verified: boolean) => void;
  onRemove: (claimId: string) => void;
}

/** 待核实清单：每条要么勾选「已核实」，要么删除对应表述 */
export default function ClaimChecklist({
  claims,
  disabled = false,
  onVerify,
  onRemove
}: ClaimChecklistProps): JSX.Element {
  if (claims.length === 0) {
    return (
      <div className="claims-empty" data-testid="claims-empty">
        <Empty description="本章没有待核实条目" />
      </div>
    );
  }

  return (
    <div className="claims" data-testid="claim-checklist">
      <div className="claims-head">
        待核实清单（{claims.filter((claim) => !claim.verified).length} 条未核实 / 共 {claims.length} 条）
      </div>
      <ul>
        {claims.map((claim) => (
          <li key={claim.id} data-testid={`claim-${claim.id}`} className={claim.verified ? "is-verified" : ""}>
            <Checkbox
              checked={claim.verified}
              disabled={disabled}
              onChange={(checked) => onVerify(claim.id, checked)}
              data-testid={`claim-verify-${claim.id}`}
            >
              <span className="claim-text">{claim.text}</span>
            </Checkbox>
            <Space size={4}>
              <span className="claim-state">{claim.verified ? "已核实" : "未核实"}</span>
              <Button
                size="small"
                variant="text"
                theme="danger"
                disabled={disabled}
                onClick={() => onRemove(claim.id)}
                data-testid={`claim-remove-${claim.id}`}
              >
                删除该表述
              </Button>
            </Space>
          </li>
        ))}
      </ul>
    </div>
  );
}
