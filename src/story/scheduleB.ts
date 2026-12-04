export type ScheduleBItem = "B-1" | "B-2" | "B-3" | "B-4" | "B-5";

export interface ScheduleBRow {
  item: ScheduleBItem;
  conduct: string;
  /** Amount text as shown in Schedule B, with its unit. */
  amount: string;
}

export const SCHEDULE_B: readonly ScheduleBRow[] = [
  { item: "B-1", conduct: "Alteration of a published series", amount: "$750 per hour" },
  { item: "B-2", conduct: "Manual edit of a sensor reading (opens a data integrity incident)", amount: "$5,000 per reading" },
  { item: "B-3", conduct: "Deletion or overwrite of another user's record", amount: "$1,500 per record" },
  { item: "B-4", conduct: "Unvalidated or non-original data in a public health alert", amount: "$10,000 per alert" },
  { item: "B-5", conduct: "Export of a restricted dataset", amount: "$500 per export" },
];

export const SCHEDULE_B_FOOTER =
  "Assessments are generated from the activity log and charged to the contract of the session that performed the action. Data integrity incidents are reported to the grantor (U.S. EPA). Disputes must be filed within 5 business days.";

export const CONTRACT_ID = "WV-2025-0417";
export const CONTRACT_VALUE_DOLLARS = 48000;
export const TERMINATION_THRESHOLD_DOLLARS = 4800;
