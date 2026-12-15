import { Link } from "react-router";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";

export default function PageNotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="Page not found"
      heading
      description="This address does not match any screen."
      action={
        <Button asChild variant="outline" size="sm">
          <Link to="/events">Go to Events</Link>
        </Button>
      }
      className="py-20"
    />
  );
}
