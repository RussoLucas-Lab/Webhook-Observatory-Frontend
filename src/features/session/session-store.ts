import { useSyncExternalStore } from "react";
import type { components } from "@/api/schema";

export interface Session {
  baseUrl: string;
  apiKey: string;
  /** What the key can do, as the API said on Connect. */
  access: components["schemas"]["Access"];
}

export type ClearReason = "disconnected" | "rejected";

interface SessionState {
  session: Session | null;
  /** Why the last session ended; null when nothing was cleared since load or the last save. */
  reason: ClearReason | null;
}

const SESSION_KEY = "wo.session";
const LAST_BASE_URL_KEY = "wo.lastBaseUrl";

/** Trims whitespace and trailing slashes. */
export function normalizeBaseUrl(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

function readStored(storage: Storage): Session | null {
  try {
    const raw = storage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const { baseUrl, apiKey, access } = parsed as Record<string, unknown>;
    if (typeof baseUrl !== "string" || typeof apiKey !== "string" || !baseUrl || !apiKey) {
      return null;
    }
    return {
      baseUrl: normalizeBaseUrl(baseUrl),
      apiKey,
      // Sessions saved before `access` existed used the admin key. The API decides anyway.
      access: access === "read_only" ? "read_only" : "admin",
    };
  } catch {
    return null;
  }
}

function load(): SessionState {
  return { session: readStored(localStorage) ?? readStored(sessionStorage), reason: null };
}

let state: SessionState = load();
const listeners = new Set<() => void>();

function setState(next: SessionState) {
  state = next;
  listeners.forEach((notify) => notify());
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getState = () => state;

export const getSession = (): Session | null => state.session;
export const getClearReason = (): ClearReason | null => state.reason;

export function getLastBaseUrl(): string | null {
  try {
    return localStorage.getItem(LAST_BASE_URL_KEY);
  } catch {
    return null;
  }
}

/** Saves to localStorage when `remember`, else to sessionStorage; never both. */
export function saveSession(input: Session, remember: boolean): void {
  const session = { ...input, baseUrl: normalizeBaseUrl(input.baseUrl) };
  const [keep, drop] = remember ? [localStorage, sessionStorage] : [sessionStorage, localStorage];
  keep.setItem(SESSION_KEY, JSON.stringify(session));
  drop.removeItem(SESSION_KEY);
  localStorage.setItem(LAST_BASE_URL_KEY, session.baseUrl);
  setState({ session, reason: null });
}

/** Removes the key from both storages. The last base URL (never the key) is kept. */
export function clearSession(reason: ClearReason): void {
  const current = state.session;
  if (current) localStorage.setItem(LAST_BASE_URL_KEY, current.baseUrl);
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  setState({ session: null, reason });
}

/** Test helper: wipes storages and in-memory state. */
export function resetSessionStore(): void {
  localStorage.clear();
  sessionStorage.clear();
  setState({ session: null, reason: null });
}

/** Test helper: re-reads the storages, as a page reload would. */
export function reloadSessionStore(): void {
  setState(load());
}

export function useSession(): Session | null {
  return useSyncExternalStore(subscribe, getState, getState).session;
}

/** Whether the key of the session can only read. */
export function useReadOnly(): boolean {
  return useSession()?.access === "read_only";
}

export function useClearReason(): ClearReason | null {
  return useSyncExternalStore(subscribe, getState, getState).reason;
}
