import { getStatusMeta, type StatusMeta, type StatusTone } from "@/lib/status";

export interface Series {
  key: "succeeded" | "other" | "retry_scheduled" | "dead_letter";
  label: string;
  tone: StatusTone;
  /** Absent for "Other", which isn't one status. */
  icon?: StatusMeta["icon"];
}

const status = (key: "succeeded" | "retry_scheduled" | "dead_letter"): Series => {
  const { label, icon, tone } = getStatusMeta("delivery", key);
  return { key, label, icon, tone };
};

/**
 * Stacked series, from the baseline up. "Other" sits between Succeeded and Retry scheduled so
 * no two neighbouring colours are hard to tell apart with colour-blind vision.
 */
export const STACK: readonly Series[] = [
  status("succeeded"),
  { key: "other", label: "Other", tone: "neutral" },
  status("retry_scheduled"),
  status("dead_letter"),
];

export const EVENTS_LABEL = "Events received";
export const EVENTS_COLOUR = "var(--wo-text)";
