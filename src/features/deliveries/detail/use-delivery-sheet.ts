import { useCallback, useEffect, useRef } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { isUuid } from "@/lib/utils";

const PARAM = "delivery";

/**
 * The open delivery lives in `?delivery=<id>`: it can be linked, and Back closes it.
 * Values that are not UUIDs are ignored.
 */
export function useDeliverySheet() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const value = params.get(PARAM);
  const deliveryId = isUuid(value) ? value : null;
  const opener = useRef<HTMLElement | null>(null);
  // A second Escape before the URL updates must not go back twice.
  const closing = useRef(false);
  useEffect(() => {
    closing.current = false;
  }, [deliveryId]);

  const open = useCallback(
    (id: string) => {
      opener.current = document.activeElement as HTMLElement | null;
      const next = new URLSearchParams(params);
      next.set(PARAM, id);
      void navigate(
        { search: `?${next}` },
        { state: { deliverySheet: true }, preventScrollReset: true },
      );
    },
    [params, navigate],
  );

  const pushed = (location.state as { deliverySheet?: boolean } | null)?.deliverySheet === true;
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    if (pushed) {
      void navigate(-1);
      return;
    }
    const next = new URLSearchParams(params);
    next.delete(PARAM);
    void navigate({ search: next.toString() }, { replace: true, preventScrollReset: true });
  }, [pushed, params, navigate]);

  /** Returns false when there is no opener to focus (a shared link). */
  const restoreFocus = useCallback(() => {
    const element = opener.current;
    if (!element?.isConnected) return false;
    element.focus();
    return true;
  }, []);

  return { deliveryId, open, close, restoreFocus };
}
