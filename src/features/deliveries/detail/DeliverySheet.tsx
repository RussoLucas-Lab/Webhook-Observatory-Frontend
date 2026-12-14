import { useState } from "react";
import { Maximize2, X } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { shortId } from "@/lib/format";
import { DeliveryDetail } from "./DeliveryDetail";

interface DeliverySheetProps {
  deliveryId: string | null;
  onClose: () => void;
  /** Returns false when there is nothing to focus, so Radix keeps its default. */
  onRestoreFocus: () => boolean;
}

export function DeliverySheet({ deliveryId, onClose, onRestoreFocus }: DeliverySheetProps) {
  // Kept while the sheet animates out.
  const [lastId, setLastId] = useState(deliveryId);
  if (deliveryId && deliveryId !== lastId) setLastId(deliveryId);
  const id = deliveryId ?? lastId;

  return (
    <Sheet open={deliveryId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="gap-0 data-[side=right]:w-[32.5rem] data-[side=right]:max-w-full data-[side=right]:sm:max-w-full motion-reduce:transition-none motion-reduce:data-closed:animate-none motion-reduce:data-open:animate-none"
        // The first focusable element changes while loading; the panel itself is stable.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.target as HTMLElement).focus();
        }}
        onCloseAutoFocus={(event) => {
          if (onRestoreFocus()) event.preventDefault();
        }}
        // A toast sits outside the panel; using it must not close the sheet.
        onInteractOutside={(event) => {
          const target = event.target as Element | null;
          if (target?.closest?.("[data-sonner-toaster]")) event.preventDefault();
        }}
      >
        {id ? (
          <>
            <SheetTitle className="sr-only">Delivery {shortId(id)}</SheetTitle>
            <DeliveryDetail
              key={id}
              id={id}
              variant="sheet"
              sheetActions={
                <>
                  <Button asChild variant="ghost" size="icon-sm">
                    <Link
                      to={`/deliveries/${id}`}
                      aria-label="Open full page"
                      title="Open full page"
                    >
                      <Maximize2 aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}>
                    <X aria-hidden="true" />
                  </Button>
                </>
              }
            />
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
