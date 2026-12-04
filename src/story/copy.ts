/**
 * Every literal UI string of the console foundation. Calm US English, no exclamation marks,
 * and only the network's long name.
 */

export const NETWORK_LONG_NAME = "Zone Ozone Monitoring for Black-carbon and Inhalable Emissions";
export const APP_NAME = "DataOps";
export const TAB_TITLE = `${APP_NAME} · ${NETWORK_LONG_NAME}`;
export const TAB_TITLE_SHARED = `${APP_NAME} · S-0001`;
export const AREA_LABEL = "Westside Valley";

export const SIDEBAR = {
  workspaceLabel: "Workspace",
  footerTitle: "All systems normal",
  footer: "Ingest healthy · 6 of 7 stations · last sync 11/29 06:00 PST",
};

export type PageId =
  | "overview"
  | "runbook"
  | "stations"
  | "data"
  | "notes"
  | "alerts"
  | "inbox"
  | "compliance"
  | "activity"
  | "notifications"
  | "signed-out";

export const NAV_ITEMS: ReadonlyArray<{ id: PageId; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "runbook", label: "Runbook" },
  { id: "stations", label: "Stations" },
  { id: "data", label: "Data review" },
  { id: "notes", label: "Notes" },
  { id: "alerts", label: "Alerts" },
  { id: "inbox", label: "Inbox" },
  { id: "compliance", label: "Compliance" },
  { id: "activity", label: "Activity log" },
  { id: "notifications", label: "Notifications" },
];

/** Names used in the breadcrumb. */
export const PAGE_NAMES: Record<PageId, string> = {
  overview: "Overview",
  runbook: "Runbook",
  stations: "Stations",
  data: "Data review",
  notes: "Notes",
  alerts: "Alerts",
  inbox: "Inbox",
  compliance: "Compliance",
  activity: "Activity log",
  notifications: "Notifications",
  "signed-out": "Signed out",
};

export const PAGE_HEADS: Record<PageId, { title: string; subtitle: string }> = {
  overview: {
    title: "Network overview",
    subtitle: "Sat 11/28/2026 · daily alert for station S6 · Fresno County, CA",
  },
  runbook: { title: "SOP-07 · Daily air quality alert", subtitle: "Revision 7 · last reviewed 03/14/2019 03:00 by service session S-0001" },
  stations: { title: "Stations", subtitle: "Seven community stations in west and south Fresno" },
  data: { title: "Data review", subtitle: "Load readings, validate a day's series and export" },
  notes: { title: "Analyst notes", subtitle: "Notes stay next to the data they describe" },
  alerts: {
    title: "Daily alert",
    subtitle:
      "Sent to the Westside Community Health Center, Westside Elementary and the neighborhood text list (340 contacts)",
  },
  inbox: {
    title: "Inbox",
    subtitle: "Resident inquiries from the neighborhood text list · replies go out as SMS from the network's number",
  },
  compliance: { title: "Compliance", subtitle: "Contract WV-2025-0417 · Data analyst services · $48,000" },
  activity: { title: "Activity log", subtitle: "" },
  notifications: { title: "Notifications", subtitle: "Everything that happened in your session, newest first" },
  "signed-out": { title: "Session S-0013", subtitle: "Signed out" },
};

export const TOP_BAR = {
  notifications: "Notifications",
  fieldChat: "Field chat",
  clockPrefix: "Live",
  clockSuffix: "PST",
  avatarInitials: "AN",
  sessionId: "S-0013",
  sessionShared: "S-0013 · shared",
  menuText: "Signed in as session S-0013 · Analyst · contract WV-2025-0417",
  menuSharedSuffix: " · control shared with S-0001 · session started 03/14/2019 03:00",
  transferredText: "Session S-0013 is now the console's service session.",
  logOut: "Log out",
  revoke: "Revoke shared access",
};

export const BANNER = {
  pending: (total: string) => `Contract WV-2025-0417 has ${total} in assessments pending review.`,
  aboveThreshold: (total: string) => `Contract WV-2025-0417 has ${total} in assessments · above the 10% termination threshold.`,
  review: "Review",
};

export const TOASTS = {
  dismiss: "Dismiss",
  region: "Notifications",
};

export const OVERVIEW = {
  openRunbook: "Open runbook",
  kpi: {
    network: "Network PM2.5",
    daily: "Daily alert · S6",
    inquiries: "Open inquiries",
    contract: "Contract",
    unit: "µg/m³",
    published: "Published",
    inProgress: "In progress",
    notStarted: "Not started",
    runbookSub: (n: number) => `Runbook ${n} of 9 steps`,
    waiting: "Waiting for a reply",
    inboxClear: "Inbox clear",
    goodStanding: "Good standing",
    threshold: "Threshold $4,800",
  },
  mapCard: { title: "Live network", sub: "Hourly PM2.5 · 7 community stations" },
  profileCard: { title: "S6 · 24-hour profile", sub: "11/28" },
  legend: { s7: "Via S7 channel", purged: "Purged", held: "On hold" },
  task: {
    title: "Today's task",
    sub: "Runbook SOP-07",
    steps: (n: number) => `${n} of 9 steps`,
    done: "Done",
    todo: "To do",
    link: "Open the runbook →",
  },
  sessions: {
    title: "Sessions",
    sub: "Console access",
    rows: [
      { id: "S-0001", pill: "Service", tone: "violet", text: "Open since 03/14/2019 03:00 · service session" },
      { id: "S-0002 to S-0012", pill: "Open", tone: "info", text: "Analyst sessions · none ever logged out" },
      { id: "S-0013", pill: "You", tone: "ok", text: "Analyst · contract WV-2025-0417" },
    ] as const,
    sharedSuffix: " · control shared with S-0001",
  },
};

export const RUNBOOK = {
  progress: (n: number) => `${n} of 9 complete`,
  open: "Open",
  referenceTitle: "Reference",
};

export const STATIONS_PAGE = {
  cameraCard: { title: "Site camera · S6", sub: "CAM-S6-01 · Central Ave" },
  referenceCaption: "Reference frame",
  referenceStamp: "11/27 14:02",
  referenceAlt: "Reference frame of the S6 site, 11/27 14:02",
  mapCard: { title: "Live network", sub: "Hourly PM2.5 · 7 community stations" },
  headers: ["Station", "Neighborhood · site", "Installed", "Status", "11/28 profile", "Live · 11/29"],
  underReview: "Under review",
};

export const MAP = {
  hudLive: "Live PM2.5 · 11/29",
  hudWind: "Wind NW 6 mph",
  legend: ["Good", "Moderate", "USG", "Unhealthy"],
  s7Label: "S7 · offline",
  underReviewLabel: "S6 · under review",
};

export const DATA_REVIEW = {
  seriesCard: { title: "Series", sub: "Completeness · daily mean · repeated values · spikes" },
  dayLabel: "Day",
  stationLabel: "Station",
  allStations: "All stations",
  showReadings: "Show readings",
  validateSeries: "Validate series",
  exportCsv: "Export CSV",
  selectOneStation: "Select one station to validate.",
  barSub: "Hourly PM2.5 (µg/m³)",
  radialTitle: "24-hour profile",
  tableTitle: "Hourly readings",
  tableHeaders: ["Hour", "PM2.5 (µg/m³)", "Status"],
  heatmapSub: "Hourly PM2.5 colored by AQI",
  exportResult: (id: string, dayLabel: string) => `Export ${id} ready · 7 columns, 24 rows (${dayLabel}).`,
  pills: { held: "On hold", purged: "Purged", s7: "S7 channel" },
};

export const NOTES_PAGE = {
  savedTitle: "Saved notes",
  newTitle: "New note",
  textareaLabel: "New note text",
  placeholder: "Write your conclusions",
  save: "Save note",
  yourNote: "Your note",
  note: "Note",
  saved: (id: string) => `Note ${id} saved.`,
  notification: { title: "Note saved", text: (id: string) => `Note ${id} saved to the analyst notes.` },
  empty: "No notes yet.",
};

export const ALERTS_PAGE = {
  stationLabel: "Station",
  codeLabel: "Release code",
  codePlaceholder: "if required",
  publishTitle: "Publish",
  publish: "Publish alert",
  previewTitle: "Preview",
  /** The preview always shows S6, the station of the daily alert. */
  previewStation: "S6" as const,
  previewSub: "S6 · 11/28",
  previewHeader: "Community Air Alert · text message",
  unit: "24-h PM2.5 · µg/m³",
  notEnough: "Not enough data",
  flag: "Orange flag for Westside Elementary · sensitive children stay indoors.",
  noFlag: "No flag.",
  recall: "A sent alert cannot be recalled.",
  published: (id: string, station: string, mean: string, n: number, category: string) =>
    `Alert published (${id}) · signed by session S-0013. Recipients: Westside Community Health Center, Westside Elementary and the neighborhood text list (340 contacts). Content: ${station}, 11/28, mean ${mean} µg/m³ over ${n} of 24 hours · AQI ${category}.`,
  notification: {
    title: "Alert published",
    text: (station: string) => `${station} 11/28 sent to 340 contacts, signed by S-0013.`,
  },
};

export const INBOX_PAGE = {
  open: "Open",
  closed: "Closed",
  replyLabel: (id: string) => `Reply to ticket ${id}`,
  replyPlaceholder: "Reply by SMS",
  send: "Send",
  typing: (name: string) => `${name} is typing…`,
  signature: "Network (S-0013)",
  notDelivered: (id: string) =>
    `Reply not delivered (${id}). Outgoing texts are on hold while S6 11/28 is under integrity review.`,
  empty: "No inquiries.",
};

export const COMPLIANCE = {
  gaugeCard: "Assessments against the threshold",
  ofThreshold: "of $4,800 termination threshold",
  pills: {
    good: "In good standing",
    pending: "Assessments pending review",
    termination: "Termination for default may be initiated",
  },
  openIncidents: "Open incidents",
  mailsCard: { title: "Sent notifications", sub: "Automatic messages to the contract holder" },
  noMail: "None.",
  delivered: "Delivered",
  opened: "Opened",
  assessmentsCard: "Assessments on this contract",
  assessmentHeaders: ["Event", "Item", "Description", "Amount", "Ref."],
  noAssessments: "No assessments.",
  scheduleCard: "Data Use Policy DUP-3 · Schedule B",
  scheduleHeaders: ["Item", "Conduct", "Amount"],
  earlierCard: "Earlier sessions with assessments",
  earlierHeaders: ["Session", "Date", "Action assessed", "Outcome"],
};

export const ACTIVITY = {
  legendTitle: "Legend",
  empty: "No events.",
  via: "via",
};

export const NOTIFICATIONS_PAGE = {
  empty: "You're all caught up.",
};

export const SIGNED_OUT = {
  banner: "Signed out",
  logoutResult: (id: string) => `Session S-0013 logged out (${id}).`,
};

export const MODAL = {
  ok: "OK",
};

export const ACCESSIBILITY = {
  skipLabel: "Main content",
  mainNav: "Main navigation",
  chatMountLabel: "Field chat",
};
