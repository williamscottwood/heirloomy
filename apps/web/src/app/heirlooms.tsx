import type { SVGProps } from "react";

/*
 * Small line drawings of common family heirlooms, drawn in code so there are
 * no image files or licences to manage. They use currentColor, so set the
 * colour with a text-* class. All are decorative (aria-hidden).
 */

type IconProps = SVGProps<SVGSVGElement>;

function Icon({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function PocketWatch(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M36 9 C 44 6, 52 8, 56 16 S 58 28, 54 32" strokeDasharray="1 3" />
      <circle cx="32" cy="9" r="4" />
      <rect x="29" y="13" width="6" height="4" rx="1" />
      <circle cx="32" cy="38" r="20" />
      <circle cx="32" cy="38" r="16" strokeWidth={1} />
      <path d="M32 24 V27 M46 38 H43 M32 52 V49 M18 38 H21" />
      <path d="M32 38 V29 M32 38 L39 42" />
      <circle cx="32" cy="38" r="1.5" fill="currentColor" />
    </Icon>
  );
}

export function CameoBrooch(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="32" cy="4" r="2" />
      <ellipse cx="32" cy="32" rx="20" ry="26" />
      <ellipse cx="32" cy="32" rx="15" ry="21" strokeWidth={1} />
      <path
        d="M36 50 C 36 46, 38 44, 40 40 C 44 34, 44 24, 38 19 C 33 15, 25 17, 24 24 L 22 29 L 20 32 L 22 33 L 22 35 L 23 36 L 22 38 C 23 40, 26 41, 28 41 L 28 50 Z"
        fill="currentColor"
        fillOpacity={0.15}
      />
      <circle cx="39" cy="24" r="4" fill="currentColor" fillOpacity={0.15} />
    </Icon>
  );
}

export function Teacup(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M24 22 C 20 18, 28 14, 24 10 M32 22 C 28 18, 36 14, 32 10" strokeWidth={1.5} />
      <path d="M14 28 H48 C 48 40, 41 47, 31 47 C 21 47, 14 40, 14 28 Z" />
      <path d="M48 31 C 56 31, 56 41, 45 41" />
      <path d="M17 34 H45" strokeWidth={1} strokeDasharray="1 4" />
      <ellipse cx="31" cy="50" rx="24" ry="5" />
    </Icon>
  );
}

export function VintageCamera(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M20 22 V16 H34 V22" />
      <rect x="44" y="17" width="6" height="5" rx="1" />
      <rect x="8" y="22" width="48" height="30" rx="3" />
      <path d="M8 30 H21 M43 30 H56" strokeWidth={1} />
      <circle cx="32" cy="37" r="10" />
      <circle cx="32" cy="37" r="6" strokeWidth={1} />
      <circle cx="32" cy="37" r="2" fill="currentColor" />
    </Icon>
  );
}

export function PhotoFrame(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="8" y="6" width="48" height="52" rx="2" />
      <rect x="15" y="13" width="34" height="38" strokeWidth={1.5} />
      <circle cx="32" cy="27" r="6" />
      <path d="M20 51 C 20 40, 44 40, 44 51" />
      <g fill="currentColor" stroke="none">
        <circle cx="11.5" cy="9.5" r="1.5" />
        <circle cx="52.5" cy="9.5" r="1.5" />
        <circle cx="11.5" cy="54.5" r="1.5" />
        <circle cx="52.5" cy="54.5" r="1.5" />
      </g>
    </Icon>
  );
}

export function Quilt(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="8" y="8" width="48" height="48" />
      <rect x="11" y="11" width="42" height="42" strokeWidth={1} strokeDasharray="2 3" />
      <path d="M24 8 V56 M40 8 V56 M8 24 H56 M8 40 H56" strokeWidth={1.5} />
      <g fill="currentColor" fillOpacity={0.2} stroke="none">
        <path d="M8 8 L24 8 L8 24 Z" />
        <path d="M56 8 L40 8 L56 24 Z" />
        <path d="M8 56 L24 56 L8 40 Z" />
        <path d="M56 56 L40 56 L56 40 Z" />
        <path d="M32 26 L38 32 L32 38 L26 32 Z" />
      </g>
    </Icon>
  );
}

/** A thin ornamental divider, for under headings. */
export function Flourish({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 16"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M4 8 H84 M116 8 H196" />
      <path d="M100 2 L106 8 L100 14 L94 8 Z" fill="currentColor" fillOpacity={0.25} />
      <circle cx="89" cy="8" r="1.8" fill="currentColor" stroke="none" />
      <circle cx="111" cy="8" r="1.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

const HEIRLOOMS = [
  { name: "Pocket watch", Drawing: PocketWatch },
  { name: "Cameo brooch", Drawing: CameoBrooch },
  { name: "Teacup", Drawing: Teacup },
  { name: "Camera", Drawing: VintageCamera },
  { name: "Portrait", Drawing: PhotoFrame },
  { name: "Quilt", Drawing: Quilt },
] as const;

/** A row of all the heirlooms with small captions, e.g. for the login page. */
export function HeirloomRow() {
  return (
    <ul className="flex flex-wrap justify-center gap-x-8 gap-y-4 text-muted" aria-hidden="true">
      {HEIRLOOMS.map(({ name, Drawing }) => (
        <li key={name} className="flex flex-col items-center gap-1">
          <Drawing className="w-14 h-14" />
          <span className="font-serif text-sm">{name}</span>
        </li>
      ))}
    </ul>
  );
}
