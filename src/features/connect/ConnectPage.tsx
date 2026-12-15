import { APP_TITLE } from "@/components/shell/use-crumbs";
import { useDocumentTitle } from "@/components/shell/use-document-title";
import { useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Radar, TriangleAlert, XOctagon } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useLocation, useNavigate } from "react-router";
import { z } from "zod";
import { request } from "@/api/client";
import { isApiError, isNetworkError } from "@/api/errors";
import type { components } from "@/api/schema";
import { useHealth, type HealthState } from "@/api/hooks/use-health";
import { Banner } from "@/components/common/Banner";
import { CopyButton } from "@/components/common/CopyButton";
import { HealthDot } from "@/components/common/HealthDot";
import { getDemoConfig } from "@/features/demo/config";
import { DemoEntry } from "@/features/demo/DemoEntry";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ConnectLocationState } from "@/routes/RequireSession";
import {
  getLastBaseUrl,
  normalizeBaseUrl,
  saveSession,
  useClearReason,
} from "@/features/session/session-store";

const DEFAULT_BASE_URL = "http://localhost:8000";
const HEALTH_DEBOUNCE_MS = 500;

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const schema = z.object({
  baseUrl: z.string().refine(isHttpUrl, "Enter an http or https URL, e.g. http://localhost:8000"),
  apiKey: z.string().trim().min(1, "Enter the admin API key"),
  remember: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

const HEALTH_TEXT: Record<HealthState, string> = {
  ok: "API healthy",
  degraded: "Database unavailable",
  unreachable: "API unreachable",
  unknown: "Checking…",
};

function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

function HealthLine({ baseUrl }: { baseUrl: string | null }) {
  const state = useHealth(baseUrl);
  const host = baseUrl ? new URL(baseUrl).host : null;
  return (
    <p role="status" className="flex items-center gap-1.5 text-xs text-fg-muted">
      <HealthDot state={baseUrl ? state : "unknown"} />
      {baseUrl ? HEALTH_TEXT[state] : "Enter a valid URL"}
      {host ? (
        <>
          {" · "}
          <span className="font-mono">{host}</span>
        </>
      ) : null}
    </p>
  );
}

export default function ConnectPage() {
  useDocumentTitle(`Connect · ${APP_TITLE}`);
  const navigate = useNavigate();
  const location = useLocation();
  const reason = useClearReason();
  const from = (location.state as ConnectLocationState | null)?.from;

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      baseUrl: getLastBaseUrl() ?? import.meta.env.VITE_API_BASE_URL ?? DEFAULT_BASE_URL,
      apiKey: "",
      remember: false,
    },
  });
  const { register, handleSubmit, control, setFocus, formState } = form;

  const [revealed, setRevealed] = useState(false);
  const [staleReason, setStaleReason] = useState(false);
  const submitting = useRef(false);

  // In a demo build the form starts closed, unless a rejected session has something to say.
  const [demo] = useState(getDemoConfig);
  const [formOpen, setFormOpen] = useState(() => demo === null || reason === "rejected");

  const baseUrlValue = useWatch({ control, name: "baseUrl" });
  const debouncedUrl = useDebounced(baseUrlValue, HEALTH_DEBOUNCE_MS);
  const healthUrl = isHttpUrl(debouncedUrl) ? normalizeBaseUrl(debouncedUrl) : null;

  const validate = useMutation({
    mutationFn: (values: FormValues) =>
      request<components["schemas"]["AccessRead"]>("GET", "/api/v1/access", {
        credentials: { baseUrl: values.baseUrl, apiKey: values.apiKey.trim() },
      }),
    meta: { skipAuthRedirect: true, errorToast: false },
    onSuccess: ({ access }, values) => {
      const session = { baseUrl: values.baseUrl, apiKey: values.apiKey.trim(), access };
      saveSession(session, values.remember);
      void navigate(from ?? "/events", { replace: true });
    },
    onError: (error) => {
      if (isApiError(error) && error.status === 401) setFocus("apiKey");
    },
    onSettled: () => {
      submitting.current = false;
    },
  });

  // Editing either field clears the previous error (and the arrival banner).
  const { reset: resetValidation } = validate;
  const onEdit = () => {
    resetValidation();
    setStaleReason(true);
  };

  function onSubmit(values: FormValues) {
    if (submitting.current) return;
    submitting.current = true;
    validate.mutate(values);
  }

  const error = validate.error;
  const showRejected =
    (isApiError(error) && error.status === 401) ||
    (!error && reason === "rejected" && !staleReason);

  return (
    <main className="grid min-h-screen place-items-center bg-background p-6">
      <div className="flex w-[380px] max-w-full flex-col gap-3.5">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground"
          >
            <Radar className="size-4" />
          </span>
          <h1 className="text-connect-title font-semibold tracking-tight">Webhook Observatory</h1>
        </div>
        <p className="text-fg-muted">
          Receive, store and forward webhooks with retries.
          {demo ? null : " Connect to your instance."}
        </p>

        {demo ? (
          <>
            <DemoEntry demo={demo} />
            <Button
              type="button"
              variant="ghost"
              aria-expanded={formOpen}
              onClick={() => setFormOpen((open) => !open)}
            >
              Connect to your own instance
            </Button>
          </>
        ) : null}

        {formOpen ? (
          <form
            onSubmit={(e) => void handleSubmit(onSubmit)(e)}
            noValidate
            className="flex flex-col gap-3.5"
          >
            <HealthLine baseUrl={healthUrl} />

            <div className="flex flex-col gap-1">
              <Label htmlFor="baseUrl" className="text-xs text-fg-muted">
                API base URL
              </Label>
              <Input
                id="baseUrl"
                type="url"
                autoComplete="url"
                spellCheck={false}
                className="font-mono"
                aria-invalid={formState.errors.baseUrl ? true : undefined}
                aria-describedby={formState.errors.baseUrl ? "baseUrl-error" : undefined}
                {...register("baseUrl", { onChange: onEdit })}
              />
              {formState.errors.baseUrl ? (
                <p id="baseUrl-error" className="text-xs text-status-dead">
                  {formState.errors.baseUrl.message}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="apiKey" className="text-xs text-fg-muted">
                Admin API key
              </Label>
              <div className="flex gap-1.5">
                <Input
                  id="apiKey"
                  type={revealed ? "text" : "password"}
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono"
                  aria-invalid={formState.errors.apiKey ? true : undefined}
                  aria-describedby={formState.errors.apiKey ? "apiKey-error" : undefined}
                  {...register("apiKey", { onChange: onEdit })}
                />
                <Button
                  type="button"
                  variant="outline"
                  aria-pressed={revealed}
                  onClick={() => setRevealed((v) => !v)}
                >
                  {revealed ? "Hide" : "Show"}
                </Button>
              </div>
              {formState.errors.apiKey ? (
                <p id="apiKey-error" className="text-xs text-status-dead">
                  {formState.errors.apiKey.message}
                </p>
              ) : null}
            </div>

            {showRejected ? (
              <Banner variant="danger" icon={XOctagon}>
                Session key rejected (401). Check the admin API key.
              </Banner>
            ) : null}
            {isNetworkError(error) ? (
              <Banner variant="warning" icon={TriangleAlert}>
                API unreachable, CORS isn&apos;t configured, or the server failed. Make sure this
                origin (<code className="font-mono">{window.location.origin}</code>) is listed in{" "}
                <code className="font-mono">CORS_ORIGINS</code>.
              </Banner>
            ) : null}
            {isApiError(error) && error.status !== 401 ? (
              <Banner variant="danger" icon={XOctagon}>
                <p>{error.detail}</p>
                {error.requestId ? (
                  <p className="mt-0.5 flex items-center gap-1 text-xs">
                    Request ID <span className="font-mono">{error.requestId}</span>
                    <CopyButton value={error.requestId} label="Copy request id" />
                  </p>
                ) : null}
              </Banner>
            ) : null}

            <div className="flex items-center gap-2">
              <Controller
                control={control}
                name="remember"
                render={({ field }) => (
                  <Checkbox
                    id="remember"
                    checked={field.value}
                    onCheckedChange={(checked) => {
                      field.onChange(checked === true);
                    }}
                    onBlur={field.onBlur}
                  />
                )}
              />
              <Label htmlFor="remember" className="font-normal text-fg-secondary">
                Remember on this device
              </Label>
            </div>

            <Button type="submit" disabled={validate.isPending}>
              {validate.isPending ? "Connecting…" : "Connect"}
            </Button>
          </form>
        ) : null}
      </div>
    </main>
  );
}
