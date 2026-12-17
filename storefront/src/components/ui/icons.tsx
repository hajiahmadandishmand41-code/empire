/** Empire icon set — hand-drawn inline SVG (stroke, currentColor, 24×24).
 * No icon dependency: they inherit the text colour, cost ~200 bytes each and
 * never block first paint with a font/CDN request.
 *
 * `flipRtl` marks glyphs whose meaning is directional (chevrons, arrows); the
 * wrapper mirrors them under [dir="rtl"] so they always point "forward".
 */
import type { SVGProps } from "react";

export type IconName =
  | "search" | "cart" | "user" | "menu" | "close" | "chevronStart" | "chevronEnd"
  | "chevronDown" | "check" | "truck" | "shield" | "tag" | "heart" | "filter"
  | "plus" | "minus" | "trash" | "arrowStart" | "package" | "store" | "spark"
  | "phone" | "mail" | "pin" | "globe" | "logout" | "grid" | "quote" | "clock"
  | "arrowEnd" | "percent" | "trending" | "bag" | "home" | "bolt" | "sliders" | "sparkles" | "help"
  | "zoom" | "alert" | "info" | "eye" | "edit" | "lock" | "building" | "wallet" | "chart";

type Props = SVGProps<SVGSVGElement> & { name: IconName; title?: string; flipRtl?: boolean };

const PATHS: Record<IconName, string> = {
  zoom: "M10.8 3a7.8 7.8 0 1 0 0 15.6 7.8 7.8 0 1 0 0-15.6Zm5.6 13.4 4.8 4.8M7.5 11h6.6M10.8 7.7v6.6",
  arrowEnd: "M4 12h16m-6.5-6.5L20 12l-6.5 6.5",
  percent: "M9.2 3.7 11 2.5a1.8 1.8 0 0 1 2 0l1.8 1.2 2.2-.1a2 2 0 0 1 1.8 1.1l1 2 .1.1 1.6 1.3a2 2 0 0 1 .5 2l-.6 2 .6 2a2 2 0 0 1-.6 2l-1.8 1.3-.9 2a2 2 0 0 1-1.8 1l-2.1-.1-1.8 1.2a1.8 1.8 0 0 1-2 0l-1.8-1.2-2.1.1a2 2 0 0 1-1.8-1l-1-2-1.7-1.3a2 2 0 0 1-.6-2l.6-2-.6-2a2 2 0 0 1 .5-2l1.7-1.4 1-2A2 2 0 0 1 7 3.6zM8.7 15.3l6.6-6.6M9 9h.01M15 15h.01",
  trending: "m2.5 16 6.4-6.4 4.4 4.4 8.2-8.2m-6 0h6v6",
  bag: "M4.6 7h14.8l1.2 12a2 2 0 0 1-2 2.3H5.4a2 2 0 0 1-2-2.3zM8.5 9V6a3.5 3.5 0 1 1 7 0v3",
  home: "M3 9.5 12 2l9 7.5V19a2 2 0 0 1-2 2h-4v-8H9v8H5a2 2 0 0 1-2-2Z",
  bolt: "M13.5 2 3 14h8L10 22l11-13h-8.5L13.5 2Z",
  sliders: "M3 6h5m4 0h9M3 12h10m4 0h4M3 18h3m4 0h11M8 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m5 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  sparkles: "M10 4.5C11.2 10 12 11 17.5 12.5 12 14 11 15 10 20.5 8.5 15 8 14 2.5 12.5 8 11 8.5 10 10 4.5ZM18 2v6m-3-3h6m-1.5 11v4m-2-2h4",
  help: "M3 15v-3a9 9 0 1 1 18 0v4q0 5-7 5m-10-9h2a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2v-3a1 1 0 0 1 1-1Zm16 0h-2a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h1a2 2 0 0 0 2-2v-3a1 1 0 0 0-1-1Z",
  search: "M10.8 3a7.8 7.8 0 1 0 0 15.6 7.8 7.8 0 1 0 0-15.6Zm5.6 13.4 4.8 4.8",
  cart: "M2 3.5h2.4L7 15a1.8 1.8 0 0 0 1.8 1.4h8.8a1.9 1.9 0 0 0 1.8-1.4l2-8.2H5.3M9.5 20.1a.9.9 0 1 1-1.8 0 .9.9 0 0 1 1.8 0Zm9.3 0a.9.9 0 1 1-1.8 0 .9.9 0 0 1 1.8 0Z",
  user: "M12 2.8a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 1 0 0-8.4ZM4.4 21a7.6 6 0 0 1 15.2 0",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6L6 18",
  chevronStart: "M14.5 5.5 8 12l6.5 6.5",
  chevronEnd: "M9.5 5.5 16 12l-6.5 6.5",
  chevronDown: "M5.5 9.5 12 16l6.5-6.5",
  check: "M5 12.5 10 17.5 19.5 7",
  truck: "M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a1.6 1.6 0 1 0 0-3.2A1.6 1.6 0 0 0 7 19Zm10 0a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2Z",
  shield: "M12 3.5 5 6v6c0 4 3 7 7 8.5 4-1.5 7-4.5 7-8.5V6l-7-2.5Zm-2.4 8.6 1.9 1.9 3.9-3.9",
  tag: "M4 4h7l9 9-7 7-9-9V4Zm3.5 3.5h.01",
  heart: "M12 21C10.5 19.9 2.4 14.1 2.4 8.9a5.4 5.4 0 0 1 9.6-3.3 5.4 5.4 0 0 1 9.6 3.3C21.6 14.1 13.5 19.9 12 21Z",
  filter: "M4 6h16M7 12h10M10 18h4",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  trash: "M4 7h16M9 7V4.8h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5",
  arrowStart: "M20 12H4m6-6-6 6 6 6",
  package: "M12 3 3.5 7.5v9L12 21l8.5-4.5v-9L12 3Zm0 18v-9m0 0L3.5 7.5M12 12l8.5-4.5",
  store: "M4 9.5V20h16V9.5M3 9.5 5.5 4h13L21 9.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM10 20v-5h4v5",
  spark: "M12 3.5 13.9 9l5.6 2-5.6 2-1.9 5.5L10.1 13 4.5 11l5.6-2L12 3.5Z",
  phone: "M7 3.5h3l1.5 4-2 1.5a12 12 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 5 5.7 2 2 0 0 1 7 3.5Z",
  mail: "M3.5 6h17v12h-17zM3.5 7l8.5 6 8.5-6",
  pin: "M12 21s6.5-6 6.5-11a6.5 6.5 0 1 0-13 0C5.5 15 12 21 12 21Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  globe: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm0 0c2.5 2.4 2.5 12.2 0 17m0-17c-2.5 2.4-2.5 12.2 0 17M3.8 9.5h16.4M3.8 14.5h16.4",
  logout: "M14 5.5H6.5v13H14M17 8.5l3.5 3.5L17 15.5M20 12h-9",
  grid: "M3 4.5A1.5 1.5 0 0 1 4.5 3h4A1.5 1.5 0 0 1 10 4.5v4A1.5 1.5 0 0 1 8.5 10h-4A1.5 1.5 0 0 1 3 8.5ZM14 4.5A1.5 1.5 0 0 1 15.5 3h4A1.5 1.5 0 0 1 21 4.5v4A1.5 1.5 0 0 1 19.5 10h-4A1.5 1.5 0 0 1 14 8.5ZM3 15.5A1.5 1.5 0 0 1 4.5 14h4A1.5 1.5 0 0 1 10 15.5v4A1.5 1.5 0 0 1 8.5 21h-4A1.5 1.5 0 0 1 3 19.5ZM14 15.5A1.5 1.5 0 0 1 15.5 14h4A1.5 1.5 0 0 1 21 15.5v4A1.5 1.5 0 0 1 19.5 21h-4A1.5 1.5 0 0 1 14 19.5Z",
  quote: "M7 7h4v6a4 4 0 0 1-4 4V7Zm6 0h4v6a4 4 0 0 1-4 4V7Z",
  clock: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm0 4.5v4.2l3 1.8",
  alert: "M12 4 2.8 20h18.4L12 4Zm0 6v4.5m0 2.5h.01",
  info: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm0 7.5v5m0-8.5h.01",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Zm9.5 2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  edit: "M4 20h4L19 9l-4-4L4 16v4Zm10-14 4 4",
  lock: "M6.5 10.5h11V20h-11zM8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7",
  building: "M4 20V5.5h9V20M13 10h7v10M7 9h3M7 12.5h3M7 16h3M16 13.5h1M16 17h1",
  wallet: "M3.5 7.5h17v11h-17zM3.5 7.5 6 4h11l2 3.5M16.5 13h1.5",
  chart: "M4 20V10m5 10V4m5 16v-7m5 7V8",
};

const DIRECTIONAL = new Set<IconName>(["chevronStart", "chevronEnd", "arrowStart", "arrowEnd"]);

export function Icon({ name, title, flipRtl, className = "h-5 w-5", ...rest }: Props) {
  const mirror = flipRtl ?? DIRECTIONAL.has(name);
  return (
    <svg
      viewBox="0 0 24 24"
      width="20" height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      className={`${className}${mirror ? " rtl:-scale-x-100" : ""}`}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      <path d={PATHS[name]} />
    </svg>
  );
}

/** The crown doubles as the top of a folded parcel. */
export function EmpireMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" className={className} aria-hidden="true" fill="currentColor">
      <path d="M1 8.4a.9.9 0 0 1 1.5-.8l10 7.3L21 4.2a1.3 1.3 0 0 1 2 0l8.5 10.7 10-7.3a.9.9 0 0 1 1.5.8l-4.7 22.2L22 38.8 5.7 30.6z" />
      <path d="m8 18 14 7 14-7-1.3 6.7L22 31 9.3 24.7z" fill="white" />
      <path d="m22 12.5 4 5-4 2.5-4-2.5z" fill="#ffbc50" />
    </svg>
  );
}
