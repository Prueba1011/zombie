import { createCameraSlice } from "@/lib/camera/storeSlice";
import { createEngineSlice } from "@/lib/engine/storeSlice";
import { createFieldChatSlice } from "@/lib/fieldchat/storeSlice";
import { INITIAL_LIVE_VALUES } from "@/lib/data/liveValues";
import { INITIAL_SERIES_OVERLAY, REPORT_DAY } from "@/lib/data/readings";
import { FIRST_GENERATED_EVENT_SEQ, SEED_EVENT, SEED_NOTE_S0012, SEED_TICKET } from "@/story/seed";
import type { StoreState } from "./store";

/** A fresh copy of the initial story state. */
export function createInitialState(): StoreState {
  return {
    events: [{ ...SEED_EVENT }],
    nextEventSeq: FIRST_GENERATED_EVENT_SEQ,
    notifications: [],
    nextNotificationSeq: 1,
    assessments: [],
    seriesOverlay: structuredClone(INITIAL_SERIES_OVERLAY),
    notes: {
      s0012InitialNote: { ...SEED_NOTE_S0012 },
      s0007DraftNote: null,
    },
    tickets: [{ ...SEED_TICKET, messages: SEED_TICKET.messages.map((m) => ({ ...m })) }],
    runbookStepsDone: { 1: false, 2: false, 3: false, 4: false, 6: false, 7: false, 8: false },
    step5Done: false,
    step9: { done: false, byS0001: false },
    liveValues: { ...INITIAL_LIVE_VALUES },
    stationOverrides: {},
    dataReview: { day: REPORT_DAY, station: "S6", revealed: false },
    publishedAlerts: {},
    pageResults: {},

    sharedModalRequest: null,
    sharedControl: false,
    signedOut: { active: false, resultText: "" },
    transferredSession: { active: false, sessionText: "" },
    activityLogSubtitle: null,
    endgameBannerText: null,
    parentInquiryStarted: false,
    earlierSessions: [],
    openIncidents: [],
    sentMails: [],
    purgeExists: false,

    ...createEngineSlice(),
    ...createCameraSlice(),
    ...createFieldChatSlice(),

    schemaVersion: 1,
  };
}

export const INITIAL_STATE: StoreState = createInitialState();
