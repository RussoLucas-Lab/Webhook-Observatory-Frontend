import { clearSession, resetSessionStore, saveSession } from "@/features/session/session-store";

export const TEST_BASE_URL = "http://api.test";
export const TEST_KEY = "test-key";

export function seedSession(
  creds = { baseUrl: TEST_BASE_URL, apiKey: TEST_KEY },
  remember = false,
) {
  saveSession(creds, remember);
}

export function clearTestSession() {
  clearSession("disconnected");
  resetSessionStore();
}
