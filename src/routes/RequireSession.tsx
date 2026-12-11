import { Navigate, Outlet, useLocation } from "react-router";
import { useSession } from "@/features/session/session-store";

export interface ConnectLocationState {
  /** Path (with search and hash) to return to after connecting. */
  from?: string;
}

/** Guards every route except /connect. Remembers the requested location. */
export function RequireSession() {
  const session = useSession();
  const location = useLocation();
  if (!session) {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/connect" replace state={{ from } satisfies ConnectLocationState} />;
  }
  return <Outlet />;
}

/** Sends a connected user away from /connect. */
export function RedirectIfConnected() {
  const session = useSession();
  const location = useLocation();
  if (session) {
    const from = (location.state as ConnectLocationState | null)?.from;
    return <Navigate to={from ?? "/events"} replace />;
  }
  return <Outlet />;
}
