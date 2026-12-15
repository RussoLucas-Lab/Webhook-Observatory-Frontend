import { normalizeBaseUrl, useSession } from "@/features/session/session-store";

export interface DemoConfig {
  baseUrl: string;
  apiKey: string;
}

/** The demo of this build, or null. Both values are public: they are baked into the bundle. */
export function readDemoConfig(
  env: Pick<ImportMetaEnv, "VITE_API_BASE_URL" | "VITE_DEMO_API_KEY">,
): DemoConfig | null {
  const apiKey = env.VITE_DEMO_API_KEY?.trim();
  const baseUrl = normalizeBaseUrl(env.VITE_API_BASE_URL ?? "");
  if (!apiKey || !/^https?:\/\//i.test(baseUrl) || !URL.canParse(baseUrl)) return null;
  return { baseUrl, apiKey };
}

/** The only place that reads the demo variables. */
export const getDemoConfig = (): DemoConfig | null => readDemoConfig(import.meta.env);

/** Whether the session is on the demo's API, whatever its key. */
export function useIsDemo(): boolean {
  const session = useSession();
  const demo = getDemoConfig();
  return demo !== null && session?.baseUrl === demo.baseUrl;
}
