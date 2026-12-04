import type { ComponentType } from "react";
import type { PageId } from "@/story/copy";
import ActionsPage from "./Alerts";
import ActivityLogPage from "./ActivityLog";
import CompliancePage from "./Compliance";
import DataReviewPage from "./DataReview";
import InboxPage from "./Inbox";
import NotesPage from "./Notes";
import NotificationsPage from "./Notifications";
import OverviewPage from "./Overview";
import RunbookPage from "./Runbook";
import SignedOutPage from "./SignedOut";
import StationsPage from "./Stations";

/** One component per page. The Console renders exactly one of them. */
export const PAGE_COMPONENTS: Record<PageId, ComponentType> = {
  overview: OverviewPage,
  runbook: RunbookPage,
  stations: StationsPage,
  data: DataReviewPage,
  notes: NotesPage,
  alerts: ActionsPage,
  inbox: InboxPage,
  compliance: CompliancePage,
  activity: ActivityLogPage,
  notifications: NotificationsPage,
  "signed-out": SignedOutPage,
};
