import type { SVGProps } from "react";
import type { PageId } from "@/story/copy";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function base(size: number, props: SVGProps<SVGSVGElement>) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    focusable: false,
    ...props,
  };
}

export function AlertIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg {...base(size, props)}>
      <path d="M12 3 2.5 20h19L12 3Z" />
      <path d="M12 10v4" />
      <path d="M12 17.5h.01" />
    </svg>
  );
}

export function ChatIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg {...base(size, props)}>
      <path d="M4 5h16v11H9l-5 4V5Z" />
    </svg>
  );
}

export function CheckIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg {...base(size, props)}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

export function BellIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg {...base(size, props)}>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z" />
      <path d="M10 20.5h4" />
    </svg>
  );
}

/** The white double-wave of the logo mark. */
export function WaveIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg {...base(size, { strokeWidth: 2.2, ...props })}>
      <path d="M2.5 9.5c2-2.4 4-2.4 6 0s4 2.4 6 0 4-2.4 6 0" />
      <path d="M2.5 15.5c2-2.4 4-2.4 6 0s4 2.4 6 0 4-2.4 6 0" />
    </svg>
  );
}

const NAV_ICON_PATHS: Record<Exclude<PageId, "signed-out">, string[]> = {
  overview: ["M3 11l9-8 9 8v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z"],
  runbook: ["M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z", "M8 8h6M8 12h6"],
  stations: ["M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z", "M12 7.5a2.5 2.5 0 1 1 0 5a2.5 2.5 0 1 1 0-5"],
  data: ["M4 20V10M10 20V4M16 20v-7M22 20H2"],
  notes: ["M5 3h10l4 4v14H5z", "M9 12h6M9 16h6"],
  alerts: ["M22 2L11 13", "M22 2l-7 20-4-9-9-4z"],
  inbox: ["M22 12h-6l-2 3h-4l-2-3H2", "M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"],
  compliance: ["M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"],
  activity: ["M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"],
  notifications: ["M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"],
};

/** The icon of a sidebar page. */
export function NavIcon({ page, size = 16, ...props }: IconProps & { page: PageId }) {
  if (page === "signed-out") return null;
  const paths = NAV_ICON_PATHS[page];
  return (
    <svg {...base(size, props)}>
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
