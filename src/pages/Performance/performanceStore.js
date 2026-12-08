// Legacy in-memory store removed — appraisals persist via /api/performance.
// Re-export option lists for any residual imports during migration.
export {
  appraisalStatusOptions as APPRAISAL_STATUS_OPTS,
  appraisalCycleOptions as CYCLE_OPTS,
} from "global/constant";
