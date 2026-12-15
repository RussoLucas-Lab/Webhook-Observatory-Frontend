import type { Destination } from "@/api/hooks/use-destinations";
import { HeaderChip } from "@/features/endpoints/HeaderChip";

export function ReceivesHelp({ destination }: { destination: Destination }) {
  const authHeader = destination.has_auth_header ? destination.auth_header_name : null;

  return (
    <section
      aria-labelledby="receives-title"
      className="flex flex-col gap-1.5 text-xs text-fg-faint"
    >
      <h2 id="receives-title" className="font-semibold text-fg-muted">
        What this destination receives
      </h2>
      <p>
        A <HeaderChip>POST</HeaderChip> with the original body and content type, and these headers:
      </p>
      <ul className="flex flex-col gap-1">
        <li>
          <HeaderChip>Idempotency-Key</HeaderChip> the delivery&apos;s id, the same on every retry
        </li>
        <li>
          <HeaderChip>X-Webhook-Observatory-Delivery-Id</HeaderChip>
        </li>
        <li>
          <HeaderChip>X-Webhook-Observatory-Event-Id</HeaderChip>
        </li>
        <li>
          <HeaderChip>X-Webhook-Observatory-Attempt</HeaderChip>
        </li>
        {authHeader ? (
          <li>
            <HeaderChip>{authHeader}</HeaderChip> the auth header
          </li>
        ) : null}
      </ul>
      <p>
        The sender&apos;s other headers and the query string aren&apos;t forwarded, and redirects
        aren&apos;t followed.
      </p>
    </section>
  );
}
