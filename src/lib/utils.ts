import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Without this, custom sizes like `text-badge` are read as colours and dropped
// when merged with `text-status-*`.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["label", "badge", "ui", "dialog-title", "title", "connect-title", "kpi"],
      animate: ["wo-pulse", "wo-pulse-slow", "wo-row-new"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
