"use client";

import { useId, useState } from "react";
import { dispatch } from "@/lib/state/action-dispatcher";
import { usePageState } from "@/lib/state/hooks";
import { NOTES_PAGE, PAGE_HEADS } from "@/story/copy";
import { Button, Card, PageHead, uiStyles } from "@/ui/primitives";
import { ResultBlock } from "@/ui/ResultBlock";
import styles from "./pages.module.css";

interface NoteRow {
  key: string;
  label: string;
  meta: string;
  text: string;
}

export default function NotesPage() {
  const state = usePageState();
  const head = PAGE_HEADS.notes;
  const textareaId = useId();
  const [text, setText] = useState("");

  const rows: NoteRow[] = [];
  const mine = state.notes.s0013;
  if (mine) rows.push({ key: "s0013", label: NOTES_PAGE.yourNote, meta: mine.meta, text: mine.text });
  const ghost = state.notes.s0007GhostNote;
  if (ghost) rows.push({ key: "s0007-ghost", label: `${NOTES_PAGE.note} · S-0007`, meta: ghost.meta, text: ghost.text });
  const draft = state.notes.s0007DraftNote;
  if (draft) rows.push({ key: "s0007-draft", label: `${NOTES_PAGE.note} · S-0007`, meta: draft.meta, text: draft.text });
  const initial = state.notes.s0012InitialNote;
  if (initial) rows.push({ key: "s0012", label: `${NOTES_PAGE.note} · S-0012`, meta: initial.meta, text: initial.text });

  function save() {
    if (text.trim() === "") return;
    dispatch("saveNote", { text });
    setText("");
  }

  const result = state.pageResults.notes;

  return (
    <>
      <PageHead title={head.title} subtitle={head.subtitle} />
      <Card
        title={NOTES_PAGE.savedTitle}
        sub={`${rows.length} ${rows.length === 1 ? "note" : "notes"}`}
      >
        {rows.length === 0 ? <p className={styles.emptyState}>{NOTES_PAGE.empty}</p> : null}
        {rows.map((row) => (
          <article key={row.key} className={styles.noteItem} data-note={row.key}>
            <div className={styles.noteLabel}>{row.label}</div>
            <div className={styles.noteMeta}>{row.meta}</div>
            <p className={styles.noteText}>{row.text}</p>
          </article>
        ))}
      </Card>
      <Card title={NOTES_PAGE.newTitle}>
        <div className={uiStyles.field}>
          <label htmlFor={textareaId}>{NOTES_PAGE.textareaLabel}</label>
          <textarea
            id={textareaId}
            className={uiStyles.textarea}
            placeholder={NOTES_PAGE.placeholder}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <div className={styles.buttonRow} style={{ marginTop: 12 }}>
          <Button variant="primary" onClick={save}>
            {NOTES_PAGE.save}
          </Button>
        </div>
        {result ? (
          <div className={styles.results}>
            <ResultBlock block={result} label="Save result" />
          </div>
        ) : null}
      </Card>
    </>
  );
}
