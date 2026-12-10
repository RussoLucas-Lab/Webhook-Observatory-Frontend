import { Radar } from "lucide-react";

export default function PlaceholderPage() {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-6">
      <Radar className="size-8 text-muted-foreground" aria-hidden="true" />
      <h1 className="text-2xl font-semibold">Webhook Observatory</h1>
      <p className="text-sm text-muted-foreground">P0 bootstrap</p>
      <p className="text-sm text-muted-foreground">
        API base URL: <code className="font-mono text-foreground">{apiBaseUrl}</code>
      </p>
    </main>
  );
}
