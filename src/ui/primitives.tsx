import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import { bandOf, colorOf, type AqiCategory } from "@/lib/data/aqi";
import { chipColorOf } from "@/story/eventCodeLegend";
import type { EventCode } from "@/story/eventCodeLegend";
import styles from "./ui.module.css";

export function PageHead({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <header className={styles.pageHead}>
      <div>
        <h1>{title}</h1>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      {children}
    </header>
  );
}

export function Card({
  title,
  sub,
  right,
  children,
  className,
  style,
  ...rest
}: {
  title?: string;
  sub?: string;
  right?: ReactNode;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
} & Omit<React.HTMLAttributes<HTMLElement>, "title">) {
  return (
    <section className={`${styles.card} ${className ?? ""}`} style={style} {...rest}>
      {title ? (
        <div className={styles.cardHead}>
          <div>
            <h2 className={styles.cardTitle}>{title}</h2>
            {sub ? <p className={styles.cardSub}>{sub}</p> : null}
          </div>
          {right}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export type PillTone = "ok" | "warn" | "bad" | "info" | "off" | "violet";

export function Pill({ tone = "off", children, title }: { tone?: PillTone; children: ReactNode; title?: string }) {
  return (
    <span className={`${styles.pill} ${styles[`pill_${tone}`]}`} title={title}>
      {children}
    </span>
  );
}

export function EventChip({ code }: { code: EventCode }) {
  return <span className={`${styles.chip} ${styles[`chip_${chipColorOf(code)}`]}`}>{code}</span>;
}

export function SessionChip({ session }: { session: string }) {
  const tone = session === "S-0001" ? "violet" : "gray";
  return <span className={`${styles.chip} ${styles[`chip_${tone}`]}`}>{session}</span>;
}

/** A value with the AQI color and category of its band. Shows "—" when there is no value. */
export function AqiTag({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) return <span className={styles.aqiEmpty}>—</span>;
  const band = bandOf(value);
  return (
    <span
      className={styles.aqiTag}
      style={{ "--tag-color": band.color } as CSSProperties}
      data-aqi-category={band.category}
      data-aqi-color={band.color}
      title={band.category}
    >
      {String(value)}
    </span>
  );
}

/** An AQI category name with the color of its band. */
export function CategoryPill({ category }: { category: AqiCategory }) {
  const color = colorOf(category);
  return (
    <span
      className={styles.aqiTag}
      style={{ "--tag-color": color } as CSSProperties}
      data-aqi-category={category}
      data-aqi-color={color}
    >
      {category}
    </span>
  );
}

export function Button({
  variant = "neutral",
  small = false,
  className,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "neutral" | "danger"; small?: boolean }) {
  const classes = [styles.btn, variant === "primary" ? styles.btn_primary : "", variant === "danger" ? styles.btn_danger : "", small ? styles.btn_small : "", className ?? ""]
    .filter(Boolean)
    .join(" ");
  return <button type={type} className={classes} {...rest} />;
}

export { styles as uiStyles };
