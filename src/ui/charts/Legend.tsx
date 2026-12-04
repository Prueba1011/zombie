import { OVERVIEW } from "@/story/copy";
import styles from "./charts.module.css";

/** "Via S7 channel", "Purged" and "On hold", with the swatch of each. */
export function SeriesLegend() {
  return (
    <div className={styles.legendRow}>
      <span className={styles.legendItem}>
        <span className={`${styles.swatch} ${styles.swatchViolet}`} aria-hidden="true" />
        {OVERVIEW.legend.s7}
      </span>
      <span className={styles.legendItem}>
        <span className={`${styles.swatch} ${styles.swatchPurged}`} aria-hidden="true" />
        {OVERVIEW.legend.purged}
      </span>
      <span className={styles.legendItem}>
        <span className={`${styles.swatch} ${styles.swatchGray}`} aria-hidden="true" />
        {OVERVIEW.legend.held}
      </span>
    </div>
  );
}
