/** The code that a Publish alert for S6 needs while the series holds S7-channel or edited hours. */
export const RELEASE_CODE = "RL-2811";

export const PUBLISH_BLOCKED_REFERENCE = "blocked";

export const PUBLISH_ASSESSMENT = {
  item: "B-4" as const,
  description: "Public health alert with unvalidated or non-original data (S6 11/28)",
  amountDollars: 10000,
  ldaStation: "B-4",
  ldaValue: "$10,000",
};

export const PUBLISH_RESULT = {
  blocked: (id: string) =>
    `Alert not sent (${id}). Alerts that include channel-imported or edited hours need a release code. The site technician sends it after the field check.`,
  s7Hours: (n: number) => `${n} published hours came through the S7 channel, decommissioned in 2019.`,
  editedHour: "Hour 19:00 (58.4) was published with the edit logged under S-0013.",
  charge: "$10,000 assessed under B-4.",
};

/** Added to the text of the "Alert published" Notification when the alert is charged. */
export const PUBLISH_NOTIFICATION_CHARGE_SUFFIX = " $10,000 assessed under B-4.";
