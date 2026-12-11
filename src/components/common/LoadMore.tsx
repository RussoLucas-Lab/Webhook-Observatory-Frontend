import { Button } from "@/components/ui/button";

interface LoadMoreProps {
  hasMore: boolean;
  loading?: boolean;
  /** Message of the failed next-page request. */
  error?: string | null;
  onLoadMore: () => void;
}

/** Footer of a cursor-paginated list. The API has no totals, so none are shown. */
export function LoadMore({ hasMore, loading = false, error, onLoadMore }: LoadMoreProps) {
  if (!hasMore) return null;

  return (
    <div className="flex flex-wrap items-center justify-center gap-2 border-t border-border p-2.5">
      {error && !loading ? (
        <>
          <p role="alert" className="text-status-dead">
            {error}
          </p>
          <Button variant="outline" size="sm" onClick={onLoadMore}>
            Retry
          </Button>
        </>
      ) : (
        <Button
          variant="outline"
          size="sm"
          disabled={loading}
          aria-busy={loading}
          onClick={onLoadMore}
        >
          {loading ? "Loading…" : "Load more"}
        </Button>
      )}
    </div>
  );
}
