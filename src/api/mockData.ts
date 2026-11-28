/**
 * 虚构演示数据：4 种页面状态（draft 生成中 / partial_failed 部分失败 /
 * review_pending 待复核 / approved 已通过）。
 * 所有企业名、人名、金额均为虚构，仅用于演示与测试。
 */
import type { Chapter, ProposalDoc, RichBlock } from "../domain/types";
import { textToBlocks } from "../domain/richtext";

function blocks(text: string): RichBlock[] {
  return textToBlocks(text);
}

function chapter(partial: Partial<Chapter> & Pick<Chapter, "id" | "index" | "title" | "fillMode">): Chapter {
  return {
    status: "generated",
    blocks: [],
    citedRefs: [],
    claims: [],
    versions: [],
    ...partial
  };
}

const REF_KB_INDUSTRY = {
  id: "ref-1",
  title: "区域产业载体调研纪要（虚构）",
  sourceType: "knowledge" as const,
  excerpt:
    "调研覆盖 6 个产业方向：智能硬件、工业软件、检测认证、供应链服务、内容电商、绿色能源。其中工业软件与检测认证的载体需求集中在 300 平米以下的小面积单元。",
  updatedAt: "2026-10-12"
};

const REF_CRM_RENEW = {
  id: "ref-2",
  title: "会员续约意向汇总（虚构）",
  sourceType: "crm" as const,
  excerpt:
    "近一季度到期的 27 家会员中，19 家表达续约意向，其中 7 家提出希望增加「资源对接场次」与「政策申报辅导」两项权益。",
  updatedAt: "2026-11-02"
};

const REF_POLICY = {
  id: "ref-3",
  title: "产业扶持政策摘编（虚构）",
  sourceType: "policy" as const,
  excerpt:
    "对入驻满 12 个月的科技型中小企业，可按实际支付服务费的 30% 申请补贴，单个企业年度上限 20 万元。",
  updatedAt: "2026-09-28"
};

const REF_MATERIAL = {
  id: "ref-4",
  title: "场地平面与工位配置表（虚构）",
  sourceType: "material" as const,
  excerpt: "A 座 3-5 层共 96 个独立办公单元，B 座 1-2 层为共享会议与路演区，可容纳 180 人活动。",
  updatedAt: "2026-08-15"
};

/** 9 章基础骨架，各状态共用，差异体现在 status / claims / versions */
export function buildChapters(overrides: Record<string, Partial<Chapter>> = {}): Chapter[] {
  const list: Chapter[] = [
    chapter({
      id: "ch-1",
      index: 1,
      title: "项目概况",
      fillMode: "ai",
      blocks: blocks(
        "本方案面向 **园区型商务会员空间** 的招商工作，覆盖 2027 年度新增会员目标与资源对接机制。\n- 目标：新增签约会员 60 家，续约率不低于 85%\n- 抓手：产业资源对接 + 政策申报辅导 + 空间服务标准化"
      ),
      citedRefs: [REF_KB_INDUSTRY],
      claims: [
        { id: "claim-1-1", text: "2027 年度新增签约会员目标为 60 家", verified: false },
        { id: "claim-1-2", text: "现有会员续约率基准为 82%", verified: false }
      ],
      versions: [
        {
          id: "v-1-a",
          label: "v1 初稿",
          createdAt: "2026-11-20 10:12",
          createdBy: "方案助手",
          blocks: blocks(
            "本方案面向园区型商务会员空间的招商工作，覆盖 2027 年度新增会员目标。\n- 目标：新增签约会员 45 家\n- 抓手：空间服务标准化"
          )
        },
        {
          id: "v-1-b",
          label: "v2 当前",
          createdAt: "2026-11-26 16:40",
          createdBy: "招商业务员 甲",
          blocks: blocks(
            "本方案面向 **园区型商务会员空间** 的招商工作，覆盖 2027 年度新增会员目标与资源对接机制。\n- 目标：新增签约会员 60 家，续约率不低于 85%\n- 抓手：产业资源对接 + 政策申报辅导 + 空间服务标准化"
          )
        }
      ]
    }),
    chapter({
      id: "ch-2",
      index: 2,
      title: "会员空间定位与客群画像",
      fillMode: "ai",
      blocks: blocks(
        "定位为 **产业资源连接平台**，而非单纯场地运营方。目标客群分三类：\n1. 处于 10-50 人规模的科技型中小企业\n2. 需要政策与供应链资源的外贸服务商\n3. 需要短租工位的项目制团队"
      ),
      citedRefs: [REF_KB_INDUSTRY, REF_CRM_RENEW],
      claims: [
        { id: "claim-2-1", text: "目标客群中 10-50 人规模企业占比 63%", verified: true },
        { id: "claim-2-2", text: "外贸服务商对政策申报辅导的需求度最高", verified: false }
      ],
      versions: [
        {
          id: "v-2-a",
          label: "v1 初稿",
          createdAt: "2026-11-20 10:25",
          createdBy: "方案助手",
          blocks: blocks("定位为场地运营方。目标客群为中小企业。")
        },
        {
          id: "v-2-b",
          label: "v2 当前",
          createdAt: "2026-11-26 16:52",
          createdBy: "招商业务员 甲",
          blocks: blocks(
            "定位为 **产业资源连接平台**，而非单纯场地运营方。目标客群分三类：\n1. 处于 10-50 人规模的科技型中小企业\n2. 需要政策与供应链资源的外贸服务商\n3. 需要短租工位的项目制团队"
          )
        }
      ]
    }),
    chapter({
      id: "ch-3",
      index: 3,
      title: "产业资源盘点",
      fillMode: "program",
      status: "generated",
      blocks: blocks(
        "本表由系统按资源库统计生成：可对接的产业资源 42 项，其中供应链 15 项、检测认证 9 项、政策服务 8 项、渠道分销 10 项。\n- 已签约合作机构：6 家\n- 待确认合作机构：11 家"
      ),
      citedRefs: [],
      claims: []
    }),
    chapter({
      id: "ch-4",
      index: 4,
      title: "招商策略与目标企业清单",
      fillMode: "ai",
      blocks: blocks(
        "采取 **三层漏斗** 策略：资源触达、深度洽谈、签约转化。\n- 资源触达：每月 2 场产业对接会，单场触达 30 家企业\n- 深度洽谈：由业务员跟进，单家不超过 3 轮\n- 签约转化：以权益包组合提升客单价"
      ),
      citedRefs: [REF_CRM_RENEW],
      claims: [{ id: "claim-4-1", text: "单场对接会平均触达 30 家企业", verified: false }],
      versions: [
        {
          id: "v-4-a",
          label: "v1 初稿",
          createdAt: "2026-11-21 09:10",
          createdBy: "方案助手",
          blocks: blocks("采取三层漏斗策略：资源触达、深度洽谈、签约转化。")
        },
        {
          id: "v-4-b",
          label: "v2 当前",
          createdAt: "2026-11-26 17:05",
          createdBy: "招商业务员 甲",
          blocks: blocks(
            "采取 **三层漏斗** 策略：资源触达、深度洽谈、签约转化。\n- 资源触达：每月 2 场产业对接会，单场触达 30 家企业\n- 深度洽谈：由业务员跟进，单家不超过 3 轮\n- 签约转化：以权益包组合提升客单价"
          )
        }
      ]
    }),
    chapter({
      id: "ch-5",
      index: 5,
      title: "政策与权益包设计",
      fillMode: "ai",
      blocks: blocks(
        "权益包分三档，均包含政策申报辅导：\n- 基础档：工位 2 个 + 每月 1 次政策咨询\n- 成长档：独立单元 + 每季度 1 次申报辅导 + 对接会 2 席\n- 伙伴档：独立单元 + 专属申报辅导 + 路演场地 1 次"
      ),
      citedRefs: [REF_POLICY],
      claims: [
        { id: "claim-5-1", text: "补贴按实际支付服务费的 30% 计算", verified: false },
        { id: "claim-5-2", text: "单个企业年度补贴上限 20 万元", verified: false }
      ],
      versions: [
        {
          id: "v-5-a",
          label: "v1 初稿",
          createdAt: "2026-11-21 14:30",
          createdBy: "方案助手",
          blocks: blocks("权益包分两档：基础档与成长档。")
        },
        {
          id: "v-5-b",
          label: "v2 当前",
          createdAt: "2026-11-26 17:20",
          createdBy: "招商业务员 甲",
          blocks: blocks(
            "权益包分三档，均包含政策申报辅导：\n- 基础档：工位 2 个 + 每月 1 次政策咨询\n- 成长档：独立单元 + 每季度 1 次申报辅导 + 对接会 2 席\n- 伙伴档：独立单元 + 专属申报辅导 + 路演场地 1 次"
          )
        }
      ]
    }),
    chapter({
      id: "ch-6",
      index: 6,
      title: "服务履约与交付标准",
      fillMode: "fixed",
      blocks: blocks(
        "本章为固定条款，不可编辑。服务响应时限：工作日 4 小时内首次响应，2 个工作日内给出处理方案。\n- 空间服务：保洁、安保、网络由运营方统一提供\n- 资源对接：每季度至少 1 场专属对接"
      )
    }),
    chapter({
      id: "ch-7",
      index: 7,
      title: "报价表",
      fillMode: "program",
      blocks: blocks("报价表由系统按审批后的报价单生成，金额以分为单位存储。"),
      quoteApproved: false
    }),
    chapter({
      id: "ch-8",
      index: 8,
      title: "团队与案例",
      fillMode: "manual",
      requiredManual: true,
      status: "generated",
      blocks: blocks(
        "招商团队 5 人，其中产业背景 3 人。\n- 案例一：某工业软件企业从 12 人扩至 34 人，续签伙伴档\n- 案例二：某检测机构通过对接会获得 2 家上游客户"
      ),
      claims: []
    }),
    chapter({
      id: "ch-9",
      index: 9,
      title: "风险与合规",
      fillMode: "ai",
      blocks: blocks(
        "主要风险与应对：\n- 政策变动：每季度复核补贴口径，方案中不承诺具体补贴金额\n- 资源履约：合作机构按季度考核，未达标退出\n- 数据合规：会员数据仅用于本平台服务，不对外提供"
      ),
      citedRefs: [REF_MATERIAL],
      claims: [{ id: "claim-9-1", text: "合作机构按季度考核", verified: false }]
    })
  ];

  return list.map((item) => ({ ...item, ...(overrides[item.id] ?? {}) }));
}

const BASE_TIME = "2026-11-27 09:30";

function doc(
  id: string,
  title: string,
  status: ProposalDoc["status"],
  overrides: Record<string, Partial<Chapter>>,
  reviewNote?: string
): ProposalDoc {
  return {
    id,
    title,
    projectName: "滨江智造会员空间（虚构）",
    status,
    updatedAt: BASE_TIME,
    chapters: buildChapters(overrides),
    reviewNote
  };
}

/** 生成中：第 3、5 章仍在生成，第 7 章报价未审批 */
export const SCENARIO_DRAFT = doc("demo-draft", "2027 年度招商方案书", "draft", {
  "ch-3": { status: "generating", blocks: [] },
  "ch-5": { status: "generating", blocks: [] },
  "ch-9": { status: "generating", blocks: [] }
});

/** 部分失败：第 4 章与第 9 章生成失败，可单独重试 */
export const SCENARIO_PARTIAL_FAILED = doc(
  "demo-partial-failed",
  "2027 年度招商方案书（部分失败）",
  "partial_failed",
  {
    "ch-4": {
      status: "failed",
      blocks: [],
      failureMessage: "素材检索超时，未取得可引用的产业资源数据（错误码 mock-gen-504）"
    },
    "ch-9": {
      status: "failed",
      blocks: [],
      failureMessage: "本章依赖的政策摘编正在更新，生成被中断（错误码 mock-gen-409）"
    }
  },
  "2 个章节生成失败，其余章节已生成。失败章节可单独重试。"
);

/** 待复核：全部生成完成，仍有待核实条目 */
export const SCENARIO_REVIEW_PENDING = doc(
  "demo-review-pending",
  "2027 年度招商方案书（待复核）",
  "review_pending",
  {},
  "全部章节已生成，仍有待核实条目，核实后可提交复核。"
);

/** 已通过：无待核实条目，复核通过 */
export const SCENARIO_APPROVED = doc(
  "demo-approved",
  "2027 年度招商方案书（已通过）",
  "approved",
  {
    "ch-1": { claims: [{ id: "claim-1-1", text: "2027 年度新增签约会员目标为 60 家", verified: true }, { id: "claim-1-2", text: "现有会员续约率基准为 82%", verified: true }] },
    "ch-2": { claims: [{ id: "claim-2-1", text: "目标客群中 10-50 人规模企业占比 63%", verified: true }, { id: "claim-2-2", text: "外贸服务商对政策申报辅导的需求度最高", verified: true }] },
    "ch-4": { claims: [{ id: "claim-4-1", text: "单场对接会平均触达 30 家企业", verified: true }] },
    "ch-5": {
      claims: [
        { id: "claim-5-1", text: "补贴按实际支付服务费的 30% 计算", verified: true },
        { id: "claim-5-2", text: "单个企业年度补贴上限 20 万元", verified: true }
      ]
    },
    "ch-9": { claims: [{ id: "claim-9-1", text: "合作机构按季度考核", verified: true }] },
    "ch-7": { quoteApproved: true, blocks: blocks("报价单已审批，以下为系统生成的报价汇总（金额单位：分）。\n- 基础档：单席 480000 分 / 年\n- 成长档：单间 1280000 分 / 年\n- 伙伴档：单间 2160000 分 / 年") }
  },
  "复核已通过，方案可对外使用。"
);

/** 状态 -> 演示文档 id，供顶部「演示状态」切换与截图脚本使用 */
export const SCENARIOS: Record<ProposalDoc["status"], string> = {
  draft: SCENARIO_DRAFT.id,
  partial_failed: SCENARIO_PARTIAL_FAILED.id,
  review_pending: SCENARIO_REVIEW_PENDING.id,
  approved: SCENARIO_APPROVED.id
};

export const ALL_SCENARIOS: ProposalDoc[] = [
  SCENARIO_DRAFT,
  SCENARIO_PARTIAL_FAILED,
  SCENARIO_REVIEW_PENDING,
  SCENARIO_APPROVED
];
