import { EndpointCard } from "./EndpointCard";

/**
 * Only the prefix: the API never returns the URL again, nor its base, so anything more would
 * be a guess.
 */
export function IngestUrlCard({ tokenPrefix }: { tokenPrefix: string }) {
  return (
    <EndpointCard title="Ingest URL">
      <p className="font-mono text-ui break-all">
        …/ingest/{tokenPrefix}
        <span className="text-fg-faint">••••</span>
      </p>
      <p className="text-xs text-fg-faint">
        The full URL was shown once at creation and can&apos;t be recovered.
      </p>
    </EndpointCard>
  );
}
