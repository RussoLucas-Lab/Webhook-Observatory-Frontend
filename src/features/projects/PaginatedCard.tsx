import { useEffect, type ReactNode } from "react";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import { isApiError } from "@/api/errors";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadMore } from "@/components/common/LoadMore";
import { SkeletonTable } from "@/components/common/Skeletons";
import { useLive } from "@/features/live/live-context";

interface PaginatedCardProps<T> {
  list: UseInfiniteQueryResult<InfiniteData<{ items: T[] }>>;
  errorTitle: string;
  columns: number;
  empty: ReactNode;
  children: (items: T[]) => ReactNode;
}

/** A configuration list with its states and "Load more". */
export function PaginatedCard<T>({
  list,
  errorTitle,
  columns,
  empty,
  children,
}: PaginatedCardProps<T>) {
  const { reportUpdated } = useLive();
  const { dataUpdatedAt } = list;
  useEffect(() => reportUpdated(dataUpdatedAt), [dataUpdatedAt, reportUpdated]);

  function content() {
    if (!list.data) {
      if (!list.isError) return <SkeletonTable rows={5} columns={columns} className="p-3.5" />;
      const error = isApiError(list.error) ? list.error : null;
      return (
        <ErrorState
          title={errorTitle}
          detail={error?.detail ?? list.error.message}
          requestId={error?.requestId ?? undefined}
          onRetry={() => void list.refetch()}
        />
      );
    }

    const items = list.data.pages.flatMap((page) => page.items);
    return (
      <>
        {items.length > 0 ? children(items) : empty}
        <LoadMore
          hasMore={list.hasNextPage}
          loading={list.isFetchingNextPage}
          error={
            list.isFetchNextPageError
              ? isApiError(list.error)
                ? list.error.detail
                : list.error.message
              : null
          }
          onLoadMore={() => void list.fetchNextPage()}
        />
      </>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">{content()}</div>
  );
}
