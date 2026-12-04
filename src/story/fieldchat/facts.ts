export const PHASES = ["driving", "parked", "walking", "at_van", "hiding"] as const;
export type Phase = (typeof PHASES)[number];

/** The fixed facts that go to the model with every question. Requirement 14. */
export const CHAT_FACTS = {
  place: "S6 site, Central Ave warehouses, west Fresno; the van is parked by the lot entrance",
  analyst: "remote analyst on DataOps session S-0013",
  inletCheck: "not done",
} as const;

/** What the camera shows at each stage. Stages 2 and 3 share one entry. */
export const CAMERA_NOW: Record<0 | 1 | 2 | 3 | 4 | 5, string> = {
  0: "a figure behind the fence",
  1: "a figure at the pole covering the sensor inlet",
  2: "a face right at the lens",
  3: "a face right at the lens",
  4: "a man walking away from the pole carrying a machete",
  5: "the sensor box covered in blood with S7 written on it",
};

/** How many earlier lines of Luis and how many chat messages go with a request. */
export const ALREADY_TYPED_COUNT = 8;
export const RECENT_CHAT_COUNT = 6;
