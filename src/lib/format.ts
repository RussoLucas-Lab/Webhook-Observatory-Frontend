/** Pure formatters. None of them throws: bad input renders as `EMPTY_VALUE`. */
export const EMPTY_VALUE = "—";

type Maybe<T> = T | null | undefined;

const pad = (n: number) => String(n).padStart(2, "0");

const isSize = (n: Maybe<number>): n is number => typeof n === "number" && n >= 0 && n < Infinity;

/** Epoch milliseconds, or `null` if the value is missing or unparsable. */
function parseTime(iso: Maybe<string>): number | null {
  if (!iso) return null;
  const time = Date.parse(iso);
  return Number.isNaN(time) ? null : time;
}

export function formatBytes(bytes: Maybe<number>): string {
  if (!isSize(bytes)) return EMPTY_VALUE;
  if (bytes < 1024) return `${bytes} B`;
  let value = bytes / 1024;
  let unit = 0;
  const units = ["KB", "MB", "GB"];
  // Compare the rounded value so we never print "1024.0 KB".
  while (unit < units.length - 1 && Number(value.toFixed(1)) >= 1024) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(1)} ${units[unit]}`;
}

/** `65 → "1m 05s"`, `3720 → "1h 02m"`; takes whole seconds. */
function formatClock(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${pad(seconds % 60)}s`;
  return `${Math.floor(seconds / 3600)}h ${pad(Math.floor((seconds % 3600) / 60))}m`;
}

export function formatDuration(ms: Maybe<number>): string {
  if (!isSize(ms)) return EMPTY_VALUE;
  if (Math.round(ms) < 1000) return `${Math.round(ms)} ms`;
  const tenths = Math.round(ms / 100) / 10;
  if (tenths < 60) return `${tenths.toFixed(1)} s`;
  return formatClock(Math.floor(ms / 1000));
}

export function formatRelative(iso: Maybe<string>, now: number = Date.now()): string {
  const time = parseTime(iso);
  if (time === null) return EMPTY_VALUE;
  const seconds = Math.floor(Math.abs(now - time) / 1000);
  if (seconds < 5) return "just now";
  const [amount, unit] =
    seconds < 60
      ? [seconds, "s"]
      : seconds < 3600
        ? [Math.floor(seconds / 60), "m"]
        : seconds < 86400
          ? [Math.floor(seconds / 3600), "h"]
          : [Math.floor(seconds / 86400), "d"];
  return time > now ? `in ${amount}${unit}` : `${amount}${unit} ago`;
}

export function formatUtc(iso: Maybe<string>): string {
  const time = parseTime(iso);
  if (time === null) return EMPTY_VALUE;
  return `${new Date(time).toISOString().slice(0, 19).replace("T", " ")} UTC`;
}

/** `HH:mm:ss.SSS` in UTC; digits beyond milliseconds are dropped. */
export function formatUtcTime(iso: Maybe<string>): string {
  const time = parseTime(iso);
  if (time === null) return EMPTY_VALUE;
  return new Date(time).toISOString().slice(11, 23);
}

export function formatCountdown(targetIso: Maybe<string>, now: number = Date.now()): string {
  const target = parseTime(targetIso);
  if (target === null) return EMPTY_VALUE;
  if (target <= now) return "due";
  // Round up so a pending target never reads "0s".
  return formatClock(Math.ceil((target - now) / 1000));
}

export function shortId(id: Maybe<string>): string {
  return id ? id.slice(0, 8) : EMPTY_VALUE;
}

/** The backend replaces sensitive header and query values with this marker. */
export function isRedacted(value: string): boolean {
  return value === "[REDACTED]";
}

export type HttpStatusClass = "1xx" | "2xx" | "3xx" | "4xx" | "5xx" | "none";

export function httpStatusClass(code: Maybe<number>): HttpStatusClass {
  if (typeof code !== "number" || !(code >= 100 && code < 600)) return "none";
  return `${Math.floor(code / 100)}xx` as HttpStatusClass;
}
