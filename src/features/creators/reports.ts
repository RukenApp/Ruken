import type { Why } from "./states.ts";

export type ReportAnswer = { leaveUp: true } | { takeDown: Why } | { putBack: true };
export {
  answerReport,
  openReportOf,
  reportPost,
  reportLimit,
  creatorCases,
  creatorCase,
  putBack,
  fanDecisionSql,
  fanMakerSql,
} from "./store/reports.ts";
