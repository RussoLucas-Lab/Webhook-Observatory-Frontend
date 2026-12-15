import {
  clearSession,
  resetSessionStore,
  saveSession,
  type Session,
} from "@/features/session/session-store";

export const TEST_BASE_URL = "http://api.test";
export const TEST_KEY = "test-key";

export function seedSession(session: Partial<Session> = {}, remember = false) {
  saveSession({ baseUrl: TEST_BASE_URL, apiKey: TEST_KEY, access: "admin", ...session }, remember);
}

export function clearTestSession() {
  clearSession("disconnected");
  resetSessionStore();
}
