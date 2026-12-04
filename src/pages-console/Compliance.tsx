"use client";

import { formatMoney } from "@/lib/data/money";
import { usePageState } from "@/lib/state/hooks";
import { assessmentsTotal } from "@/lib/state/store";
import { COMPLIANCE, PAGE_HEADS } from "@/story/copy";
import { SCHEDULE_B, SCHEDULE_B_FOOTER, TERMINATION_THRESHOLD_DOLLARS } from "@/story/scheduleB";
import { Gauge } from "@/ui/charts/Gauge";
import { Card, PageHead, Pill, uiStyles } from "@/ui/primitives";
import styles from "./pages.module.css";

export default function CompliancePage() {
  const state = usePageState();
  const head = PAGE_HEADS.compliance;
  const total = assessmentsTotal(state);
  const pill =
    total >= TERMINATION_THRESHOLD_DOLLARS
      ? { tone: "bad" as const, text: COMPLIANCE.pills.termination }
      : total > 0
        ? { tone: "warn" as const, text: COMPLIANCE.pills.pending }
        : { tone: "ok" as const, text: COMPLIANCE.pills.good };

  return (
    <>
      <PageHead title={head.title} subtitle={head.subtitle} />

      <Card title={COMPLIANCE.gaugeCard}>
        <div className={styles.gaugeRow}>
          <Gauge
            total={total}
            threshold={TERMINATION_THRESHOLD_DOLLARS}
            label={`${formatMoney(total)} of ${formatMoney(TERMINATION_THRESHOLD_DOLLARS)} termination threshold`}
          />
          <div>
            <div className={styles.totalValue} data-total={total}>
              {formatMoney(total)}
            </div>
            <div className={styles.totalSub}>{COMPLIANCE.ofThreshold}</div>
            <Pill tone={pill.tone}>{pill.text}</Pill>
            {state.openIncidents.length > 0 ? (
              <>
                <h3 className={styles.stepModule} style={{ marginTop: 14 }}>
                  {COMPLIANCE.openIncidents}
                </h3>
                <ul className={styles.incidents}>
                  {state.openIncidents.map((incident) => (
                    <li key={incident}>{incident}</li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        </div>
      </Card>

      <Card title={COMPLIANCE.mailsCard.title} sub={COMPLIANCE.mailsCard.sub}>
        {state.sentMails.length === 0 ? (
          <p className={styles.emptyState}>{COMPLIANCE.noMail}</p>
        ) : (
          <div className={styles.stack}>
            {state.sentMails.map((mail, index) => (
              <article key={index} className={styles.mail}>
                <div className={styles.mailSubject}>{mail.subject}</div>
                <div className={styles.mailLine}>{mail.senderLine}</div>
                <div className={styles.mailPills}>
                  <Pill tone="ok">{COMPLIANCE.delivered}</Pill>
                  <Pill tone="info">{COMPLIANCE.opened}</Pill>
                </div>
                <p>{mail.body}</p>
              </article>
            ))}
          </div>
        )}
      </Card>

      <Card title={COMPLIANCE.assessmentsCard}>
        {state.assessments.length === 0 ? (
          <p className={styles.emptyState}>{COMPLIANCE.noAssessments}</p>
        ) : (
          <div className={uiStyles.tableWrap}>
            <table className={uiStyles.table} data-table="assessments">
              <thead>
                <tr>
                  {COMPLIANCE.assessmentHeaders.map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {state.assessments.map((a) => (
                  <tr key={a.id} data-assessment={a.id}>
                    <td className={uiStyles.mono}>{a.id}</td>
                    <td>{a.item}</td>
                    <td>{a.description}</td>
                    <td data-amount={a.amountDollars}>{formatMoney(a.amountDollars)}</td>
                    <td className={uiStyles.mono}>{a.causingEventId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title={COMPLIANCE.scheduleCard}>
        <div className={uiStyles.tableWrap}>
          <table className={uiStyles.table} data-table="schedule-b">
            <thead>
              <tr>
                {COMPLIANCE.scheduleHeaders.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SCHEDULE_B.map((row) => (
                <tr key={row.item}>
                  <td>{row.item}</td>
                  <td>{row.conduct}</td>
                  <td>{row.amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={styles.footnote}>{SCHEDULE_B_FOOTER}</p>
      </Card>

      {state.earlierSessions.length > 0 ? (
        <Card title={COMPLIANCE.earlierCard}>
          <div className={uiStyles.tableWrap}>
            <table className={uiStyles.table} data-table="earlier-sessions">
              <thead>
                <tr>
                  {COMPLIANCE.earlierHeaders.map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {state.earlierSessions.map((row) => (
                  <tr key={row.session}>
                    <td>{row.session}</td>
                    <td>{row.date}</td>
                    <td>{row.action}</td>
                    <td>{row.outcome}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </>
  );
}
