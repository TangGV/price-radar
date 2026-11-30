/**
 * Need More Tokens 和 Artificial Analysis 在 2026-11-30 的测试里能从 HTML/RSC 读出价格，
 * 但没有文档化的静态 JSON。Phase-1 不解析页面，也不去打页面里列出的第三方 /api/status。
 */
export interface DeferredFeed {
  id: "needmoretokens" | "artificialanalysis";
  status: "deferred";
  reason: string;
}

export const PHASE2_FEEDS: readonly DeferredFeed[] = [
  {
    id: "needmoretokens",
    status: "deferred",
    reason: "没有文档化的静态 JSON 导出。Phase-1 不把 HTML/RSC 解析当作主路径。",
  },
  {
    id: "artificialanalysis",
    status: "deferred",
    reason: "榜单页没有公开 JSON 导出。表格上的「价格」还是每任务成本，不能直接当成每百万 token 单价。",
  },
];

export function phase2Status(): readonly DeferredFeed[] {
  return PHASE2_FEEDS;
}
