import { useSyncExternalStore } from "react";

let unreachable = false;
const listeners = new Set<() => void>();

function set(value: boolean) {
  if (unreachable === value) return;
  unreachable = value;
  listeners.forEach((notify) => notify());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const markUnreachable = () => set(true);
export const markReachable = () => set(false);
export const isUnreachable = () => unreachable;

export function useConnectivity(): { unreachable: boolean } {
  const value = useSyncExternalStore(subscribe, isUnreachable, isUnreachable);
  return { unreachable: value };
}
