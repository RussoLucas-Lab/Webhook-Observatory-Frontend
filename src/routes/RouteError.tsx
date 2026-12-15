import { Link, useRouteError } from "react-router";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

function messageOf(error: unknown): string | undefined {
  if (error instanceof Error) return error.message || undefined;
  if (typeof error === "string") return error || undefined;
  return undefined;
}

/** The `errorElement` of the shell's children and of the two top-level routes. */
export function RouteError() {
  const message = messageOf(useRouteError());
  return (
    <div className="flex min-h-[50svh] flex-col items-center justify-center gap-2 px-4 py-20 text-center">
      <TriangleAlert aria-hidden="true" className="size-6 text-status-dead" />
      <h1 className="font-semibold">This screen couldn&apos;t be shown</h1>
      <p className="max-w-md text-fg-muted">
        The app may have been updated, or it hit an error. Reloading usually fixes it.
      </p>
      {message ? (
        <code className="max-w-xl break-words font-mono text-xs text-fg-secondary">{message}</code>
      ) : null}
      <div className="mt-2 flex gap-2">
        <Button size="sm" onClick={() => window.location.reload()}>
          Reload
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link to="/events">Go to Events</Link>
        </Button>
      </div>
    </div>
  );
}
