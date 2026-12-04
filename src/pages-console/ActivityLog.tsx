"use client";

import { usePageState } from "@/lib/state/hooks";
import { ACTIVITY, PAGE_HEADS } from "@/story/copy";
import { EVENT_LEGEND_TEXT } from "@/story/eventCodeLegend";
import { defaultActivitySubtitle } from "@/story/seed";
import { Card, EventChip, PageHead, SessionChip } from "@/ui/primitives";
import styles from "./pages.module.css";

export default function ActivityLogPage() {
  const state = usePageState();
  const head = PAGE_HEADS.activity;
  const ownEvents = state.events.filter((e) => e.session === "S-0013").length;
  const subtitle = state.activityLogSubtitle ?? defaultActivitySubtitle(ownEvents);
  // Newest first: events are stored oldest first.
  const events = [...state.events].reverse();

  return (
    <>
      <PageHead title={head.title} subtitle={subtitle} />
      <Card>
        {events.length === 0 ? <p className={styles.emptyState}>{ACTIVITY.empty}</p> : null}
        <div className={styles.activityTimeline} data-timeline="">
          {events.map((event) => (
            <div key={event.id} className={styles.eventRow} data-event={event.id} data-code={event.code} data-session={event.session}>
              <div>
                <EventChip code={event.code} />
              </div>
              <div>
                <div className={styles.eventTop}>
                  <span className={styles.eventId}>{event.id}</span>
                  <span className={styles.eventTime}>{event.time}</span>
                  <SessionChip session={event.session} />
                </div>
                <div className={styles.eventDetail}>
                  {[event.station, event.value].filter((part) => part !== "").join(" · ") || "—"}
                  {event.ref ? <span> · {event.ref}</span> : null}
                </div>
                {event.via ? (
                  <div className={styles.eventVia}>
                    {ACTIVITY.via} {event.via}
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </Card>
      <Card title={ACTIVITY.legendTitle}>
        <p className={styles.legendText}>{EVENT_LEGEND_TEXT}</p>
      </Card>
    </>
  );
}
