import { useRef, useState } from "react";
import type { FieldPath, FieldValues, UseFormSetError, UseFormSetFocus } from "react-hook-form";
import { useUpdateEndpoint, type Endpoint } from "@/api/hooks/use-endpoints";
import { readSaveError, type SubmitFailure } from "@/api/submit-error";
import type { EndpointPatch } from "./endpoint-form";
import { closesDialog } from "./settings-failure";

/** Saving one card's form: once at a time, closing when there is nothing left to say. */
export function useSettingsSave<Values extends FieldValues>({
  base,
  fields,
  setError,
  setFocus,
  onClose,
}: {
  /** The endpoint as the dialog was opened. */
  base: Endpoint;
  fields: readonly FieldPath<Values>[];
  setError: UseFormSetError<Values>;
  setFocus: UseFormSetFocus<Values>;
  onClose: () => void;
}) {
  const { save, isPending } = useUpdateEndpoint(base);
  const [failure, setFailure] = useState<SubmitFailure | null>(null);
  const inFlight = useRef(false);

  async function submit(patch: EndpointPatch) {
    if (inFlight.current) return;
    if (Object.keys(patch).length === 0) {
      onClose();
      return;
    }
    inFlight.current = true;
    setFailure(null);
    try {
      await save(patch);
      onClose();
    } catch (error) {
      if (closesDialog(error)) {
        onClose();
        return;
      }
      const result = readSaveError(error as Error, setError, fields);
      setFailure(result.failure);
      if (result.focus) setFocus(result.focus);
    } finally {
      inFlight.current = false;
    }
  }

  return { submit, isPending, failure };
}
