import type { ActionName, ResultBlock as ResultBlockData } from "@/lib/state/store";
import { Button } from "./primitives";
import styles from "./ui.module.css";

/** A tinted message block. Line breaks of the text are kept. */
export function ResultBlock({
  block,
  onAction,
  label,
}: {
  block: ResultBlockData;
  onAction?: (actionName: ActionName) => void;
  label?: string;
}) {
  return (
    <div className={`${styles.result} ${styles[`result_${block.tint}`]}`} role="group" aria-label={label ?? "Result"}>
      <span>{block.text}</span>
      {block.action ? (
        <Button
          small
          onClick={() => onAction?.(block.action!.actionName)}
        >
          {block.action.label}
        </Button>
      ) : null}
    </div>
  );
}
