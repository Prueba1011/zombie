import { formatMoney } from "@/lib/data/money";
import { assessmentsTotal, type StoreState } from "@/lib/state/store";
import { BANNER } from "@/story/copy";
import { TERMINATION_THRESHOLD_DOLLARS } from "@/story/scheduleB";
import styles from "./shell.module.css";

/** The contract banner, or the endgame banner text that replaces it. */
export function ContractBanner({ state }: { state: StoreState }) {
  if (state.endgameBannerText) {
    return (
      <div className={`${styles.banner} ${styles.bannerRed}`} data-banner="endgame">
        <span>{state.endgameBannerText}</span>
      </div>
    );
  }
  const total = assessmentsTotal(state);
  if (total <= 0) return null;
  const red = total >= TERMINATION_THRESHOLD_DOLLARS;
  return (
    <div className={`${styles.banner} ${red ? styles.bannerRed : ""}`} data-banner="contract">
      <span>
        {red ? BANNER.aboveThreshold(formatMoney(total)) : BANNER.pending(formatMoney(total))}
      </span>
      <a href="#/compliance" className={styles.bannerLink}>
        {BANNER.review}
      </a>
    </div>
  );
}
