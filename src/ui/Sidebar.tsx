import { formatMoney } from "@/lib/data/money";
import { openTicketCount, unreadCount } from "@/lib/state/hooks";
import { assessmentsTotal, type StoreState } from "@/lib/state/store";
import { NAV_ITEMS, NETWORK_LONG_NAME, SIDEBAR, type PageId, ACCESSIBILITY } from "@/story/copy";
import { NavIcon, WaveIcon } from "./icons";
import styles from "./shell.module.css";

export function Sidebar({ state, active }: { state: StoreState; active: PageId }) {
  const inbox = openTicketCount(state);
  const unread = unreadCount(state);
  const total = assessmentsTotal(state);
  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <div className={styles.logoMark} aria-hidden="true">
          <WaveIcon size={20} />
        </div>
        <div>
          <div className={styles.brandName}>DataOps</div>
          <div className={styles.brandSub}>{NETWORK_LONG_NAME}</div>
        </div>
      </div>
      <div className={styles.groupLabel}>{SIDEBAR.workspaceLabel}</div>
      <nav className={styles.nav} aria-label={ACCESSIBILITY.mainNav}>
        {NAV_ITEMS.map((item) => {
          const isActive = item.id === active;
          let badge: { text: string; gray: boolean } | null = null;
          if (item.id === "inbox" && inbox > 0) badge = { text: String(inbox), gray: false };
          if (item.id === "notifications" && unread > 0) badge = { text: String(unread), gray: false };
          if (item.id === "compliance" && total > 0) badge = { text: formatMoney(total), gray: true };
          return (
            <a
              key={item.id}
              href={`#/${item.id}`}
              className={`${styles.navItem} ${isActive ? styles.navItemActive : ""}`}
              aria-current={isActive ? "page" : undefined}
            >
              <span className={styles.navLabel}>
                <NavIcon page={item.id} />
                {item.label}
              </span>
              {badge ? (
                <span className={`${styles.badge} ${badge.gray ? styles.badgeGray : ""}`} data-badge={item.id}>
                  {badge.text}
                </span>
              ) : null}
            </a>
          );
        })}
      </nav>
      <div className={styles.sidebarFooter}>
        <b className={styles.sidebarFooterTitle}>
          <span className={styles.liveDot} aria-hidden="true" />
          {SIDEBAR.footerTitle}
        </b>
        {SIDEBAR.footer}
      </div>
    </aside>
  );
}
