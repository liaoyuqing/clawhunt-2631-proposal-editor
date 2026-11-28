import { useMemo, useState } from "react";
import { Button, Radio, RadioGroup, Space, Tag } from "tdesign-react";
import { compareBlocks, type DiffOp } from "../domain/diff";
import type { ChapterVersion } from "../domain/types";

export interface VersionCompareProps {
  versions: ChapterVersion[];
  /** 初始左版本下标，默认倒数第二版 */
  initialLeftIndex?: number;
  /** 初始右版本下标，默认最后一版 */
  initialRightIndex?: number;
}

function DiffColumn({ ops, side }: { ops: DiffOp[]; side: "left" | "right" }): JSX.Element {
  return (
    <div className="vc-column" data-testid={`vc-${side}`}>
      {ops.map((op, index) => {
        const removed = side === "left" && op.type === "delete";
        const added = side === "right" && op.type === "insert";
        const className = removed ? "vc-del" : added ? "vc-ins" : "vc-eq";
        return (
          <span
            key={`${side}-${index}`}
            className={className}
            data-diff={removed ? "delete" : added ? "insert" : "equal"}
          >
            {op.text}
          </span>
        );
      })}
    </div>
  );
}

/** 版本对比组件：左右并排，左栏标删除、右栏标新增，底部给统计数字 */
export default function VersionCompare({
  versions,
  initialLeftIndex,
  initialRightIndex
}: VersionCompareProps): JSX.Element {
  const defaultRight = initialRightIndex ?? Math.max(versions.length - 1, 0);
  const defaultLeft = initialLeftIndex ?? Math.max(defaultRight - 1, 0);
  const [leftIndex, setLeftIndex] = useState(defaultLeft);
  const [rightIndex, setRightIndex] = useState(defaultRight);

  const left = versions[leftIndex];
  const right = versions[rightIndex];

  const result = useMemo(() => {
    if (!left || !right) return null;
    return compareBlocks(left.blocks, right.blocks);
  }, [left, right]);

  if (versions.length < 2) {
    return (
      <div className="vc-empty" data-testid="version-compare-empty">
        本章只有 1 个版本，产生第 2 个版本后可以进行对比。
      </div>
    );
  }

  return (
    <div className="vc" data-testid="version-compare">
      <div className="vc-toolbar">
        <Space breakLine size={12}>
          <span className="vc-label">左版本</span>
          <span className="vc-select" data-testid="vc-left-select">
          <RadioGroup
            value={String(leftIndex)}
            onChange={(value) => setLeftIndex(Number(value))}
            size="small"
          >
            {versions.map((version, index) => (
              <Radio key={version.id} value={String(index)}>
                {version.label}
              </Radio>
            ))}
          </RadioGroup>
          </span>
        </Space>
        <Space breakLine size={12}>
          <span className="vc-label">右版本</span>
          <span className="vc-select" data-testid="vc-right-select">
          <RadioGroup
            value={String(rightIndex)}
            onChange={(value) => setRightIndex(Number(value))}
            size="small"
          >
            {versions.map((version, index) => (
              <Radio key={version.id} value={String(index)}>
                {version.label}
              </Radio>
            ))}
          </RadioGroup>
          </span>
        </Space>
        <Button
          size="small"
          variant="text"
          onClick={() => {
            setLeftIndex(defaultLeft);
            setRightIndex(defaultRight);
          }}
        >
          重置对比
        </Button>
      </div>

      {result ? (
        <>
          <div className="vc-head">
            <div>
              {left.label} · {left.createdAt} · {left.createdBy}
            </div>
            <div>
              {right.label} · {right.createdAt} · {right.createdBy}
            </div>
          </div>
          <div className="vc-body">
            <DiffColumn ops={result.left} side="left" />
            <DiffColumn ops={result.right} side="right" />
          </div>
          <div className="vc-stats" data-testid="version-compare-stats">
            <Tag theme="success" variant="light">
              新增 {result.stats.addedChars} 字
            </Tag>
            <Tag theme="danger" variant="light">
              删除 {result.stats.removedChars} 字
            </Tag>
            <Tag theme="default" variant="light">
              未变 {result.stats.equalChars} 字
            </Tag>
          </div>
        </>
      ) : null}
    </div>
  );
}
