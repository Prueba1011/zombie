"use client";

import { useState } from "react";
import { dispatch } from "@/lib/state/action-dispatcher";
import { usePageState } from "@/lib/state/hooks";
import type { Ticket } from "@/lib/state/store";
import { INBOX_PAGE, PAGE_HEADS } from "@/story/copy";
import { Button, Card, PageHead, Pill, uiStyles } from "@/ui/primitives";
import { ResultBlock } from "@/ui/ResultBlock";
import styles from "./pages.module.css";

function TicketCard({
  ticket,
  result,
}: {
  ticket: Ticket;
  result: { tint: "info" | "warn" | "bad" | "ok"; text: string } | null;
}) {
  const [text, setText] = useState("");
  const inputId = `reply-${ticket.id.replace("#", "")}`;

  function send() {
    if (text.trim() === "") return;
    dispatch("replyToInquiry", { ticketId: ticket.id, text });
    setText("");
  }

  return (
    <Card data-ticket={ticket.id}>
      <div className={styles.ticketHead}>
        <div>
          <div className={styles.ticketTitle}>
            {ticket.id} · {ticket.name}
          </div>
          <div className={styles.ticketRole}>{ticket.role}</div>
        </div>
        <Pill tone={ticket.open ? "info" : "off"}>{ticket.open ? INBOX_PAGE.open : INBOX_PAGE.closed}</Pill>
      </div>
      <div className={styles.bubbles}>
        {ticket.messages.map((message, index) => {
          const outgoing = message.sender === INBOX_PAGE.signature;
          return (
            <div key={index} className={`${styles.bubble} ${outgoing ? styles.bubbleOut : ""}`} data-ticket-message="">
              <div className={styles.bubbleMeta}>
                {message.sender} · {message.time}
              </div>
              <div>{message.text}</div>
            </div>
          );
        })}
      </div>
      {ticket.typing ? <div className={styles.typing}>{INBOX_PAGE.typing(ticket.name)}</div> : null}
      {ticket.open ? (
        <div className={styles.replyRow}>
          <div className={uiStyles.field} style={{ flex: 1 }}>
            <label htmlFor={inputId}>{INBOX_PAGE.replyLabel(ticket.id)}</label>
            <input
              id={inputId}
              className={uiStyles.input}
              type="text"
              placeholder={INBOX_PAGE.replyPlaceholder}
              value={text}
              autoComplete="off"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") send();
              }}
            />
          </div>
          <Button variant="primary" onClick={send} aria-label={`Send reply to ticket ${ticket.id}`}>
            {INBOX_PAGE.send}
          </Button>
        </div>
      ) : null}
      {result ? (
        <div className={styles.results}>
          <ResultBlock block={result} label="Reply result" />
        </div>
      ) : null}
    </Card>
  );
}

export default function InboxPage() {
  const state = usePageState();
  const head = PAGE_HEADS.inbox;
  // Newest first: tickets are stored oldest first.
  const tickets = [...state.tickets].reverse();
  const result = state.pageResults.inbox;

  return (
    <>
      <PageHead title={head.title} subtitle={head.subtitle} />
      {tickets.length === 0 ? <p className={styles.emptyState}>{INBOX_PAGE.empty}</p> : null}
      {tickets.map((ticket) => (
        <TicketCard
          key={ticket.id}
          ticket={ticket}
          result={result && result.ticketId === ticket.id ? result.block : null}
        />
      ))}
    </>
  );
}
