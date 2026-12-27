import { importanceFontSize, importanceTier, type ImportanceTier } from "@app/shared";

// Quiet ratings stay readable but low-key; treasures stand out in sunny yellow.
const TIER_CLASSES: Record<ImportanceTier, string> = {
  quiet: "bg-surface/90 text-muted border border-line font-semibold",
  middle: "bg-accent-soft text-accent-dark border-2 border-surface font-bold",
  treasure: "bg-sun text-ink border-2 border-surface font-bold shadow-md",
};

/**
 * An entry's importance as a round badge with just the number. It grows and
 * gets bolder from 1 (not important) to 10 (a family treasure). Renders
 * nothing for unrated entries.
 */
export function ImportanceNumber({
  importance,
  smallest = 15,
  largest = 30,
  className = "",
}: {
  importance: number | null;
  /** Font sizes in px for 1 and for 10. */
  smallest?: number;
  largest?: number;
  className?: string;
}) {
  if (importance === null) {
    return null;
  }
  const fontSize = importanceFontSize(importance, smallest, largest);
  return (
    <span
      role="img"
      aria-label={`Importance ${importance} of 10`}
      title={`Importance ${importance} of 10`}
      className={`inline-flex items-center justify-center rounded-full font-display leading-none ${TIER_CLASSES[importanceTier(importance)]} ${className}`}
      style={{ fontSize, minWidth: Math.round(fontSize * 1.8), height: Math.round(fontSize * 1.8) }}
    >
      {importance}
    </span>
  );
}
