import { Construction } from "lucide-react";
import { useParams } from "react-router";
import { EmptyState } from "@/components/common/EmptyState";
import { IdChip } from "@/components/common/IdChip";

interface ScreenPlaceholderProps {
  title: string;
  /** Detail routes show the id from the URL. */
  detail?: boolean;
}

/** Stand-in for screens built in later phases. */
export function ScreenPlaceholder({ title, detail }: ScreenPlaceholderProps) {
  const { id } = useParams();
  return (
    <div className="p-5">
      <h1 className="text-title font-semibold">{title}</h1>
      <EmptyState
        icon={Construction}
        title="Not built yet"
        description={
          <>
            <p>This screen arrives in a later phase.</p>
            {detail && id ? (
              <p className="mt-1">
                <IdChip id={id} />
              </p>
            ) : null}
          </>
        }
      />
    </div>
  );
}
