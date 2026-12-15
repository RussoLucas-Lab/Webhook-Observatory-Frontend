import { useMemo, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { isApiError } from "@/api/errors";
import type { Destination } from "@/api/hooks/use-destinations";
import { failureOf, readSaveError, UNKNOWN_SAVE, type SubmitFailure } from "@/api/submit-error";
import { SubmitFailureBanner } from "@/components/common/FormErrors";
import { Button } from "@/components/ui/button";
import { useReadOnly } from "@/features/session/session-store";
import { WriteButton } from "@/features/session/write-access";
import { AuthHeaderFields } from "./AuthHeaderFields";
import {
  AUTH_HEADER_REMOVAL,
  DESTINATION_FIELDS,
  editSchema,
  toDestinationPatch,
  toDestinationValues,
  type DestinationValues,
} from "./destination-form";
import { DestinationFields } from "./DestinationFields";
import { RemoveAuthHeaderDialog } from "./RemoveAuthHeaderDialog";
import type { DestinationWriter } from "./use-destination-writer";

const ID = "destination";

interface DestinationFormProps {
  destination: Destination;
  writer: DestinationWriter;
}

export function DestinationForm({ destination, writer }: DestinationFormProps) {
  const saved = useMemo(() => toDestinationValues(destination), [destination]);
  const { register, handleSubmit, reset, resetField, setError, setFocus, formState } =
    useForm<DestinationValues>({
      resolver: zodResolver(editSchema(destination)),
      defaultValues: saved,
      // The destination can change under the form: an untouched field takes the new value,
      // a changed one keeps the typed text.
      values: saved,
      resetOptions: { keepDirtyValues: true },
    });
  // Both read on every render: the form only tracks what is read, and keeping what was typed
  // depends on it.
  const { errors, isDirty } = formState;
  void formState.dirtyFields;

  /** Drops what was typed. `resetOptions` applies to explicit resets too, so it is turned off. */
  const replace = (values: DestinationValues) => reset(values, { keepDirtyValues: false });

  /** What a running save sends, which decides what it says. */
  const [saving, setSaving] = useState<"url" | "other" | null>(null);
  const [note, setNote] = useState<"saved" | "unchanged" | null>(null);
  const [failure, setFailure] = useState<SubmitFailure | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeFailure, setRemoveFailure] = useState<SubmitFailure | null>(null);
  const removed = useRef(false);
  const removeButton = useRef<HTMLButtonElement>(null);
  const readOnly = useReadOnly();
  const busy = writer.pending || saving !== null;

  async function submit(values: DestinationValues) {
    // Enter in a field submits the form without its button.
    if (readOnly || writer.isBusy()) return;
    setFailure(null);
    setNote(null);
    const patch = toDestinationPatch(destination, values);
    if (Object.keys(patch).length === 0) {
      setNote("unchanged");
      return;
    }
    setSaving(patch.url === undefined ? "other" : "url");
    try {
      const updated = await writer.write(patch);
      if (!updated) return;
      // The API's answer, with the value's input empty again.
      replace(toDestinationValues(updated));
      setNote("saved");
    } catch (error) {
      // The screen turns into "not found".
      if (isApiError(error) && error.status === 404) return;
      const result = readSaveError(error as Error, setError, DESTINATION_FIELDS);
      setFailure(result.failure);
      if (result.focus) setFocus(result.focus);
    } finally {
      setSaving(null);
    }
  }

  async function remove() {
    if (writer.isBusy()) return;
    setRemoveFailure(null);
    try {
      // The only body with a `null`: no save of the form can remove the header.
      if (!(await writer.write(AUTH_HEADER_REMOVAL))) return;
      resetField("auth_header.name", { defaultValue: "" });
      resetField("auth_header.value", { defaultValue: "" });
      removed.current = true;
      setRemoving(false);
    } catch (error) {
      if (isApiError(error) && error.status === 404) setRemoving(false);
      else setRemoveFailure(failureOf(error as Error));
    }
  }

  function discard() {
    if (busy) return;
    replace(saved);
    setFailure(null);
    setNote(null);
  }

  const status =
    saving === "url"
      ? "The server checks the host name. This can take about 3 s."
      : note === "saved"
        ? "Saved"
        : note === "unchanged"
          ? "No changes to save"
          : null;
  const saveLabel = saving === "url" ? "Checking DNS…" : saving ? "Saving…" : "Save changes";
  const nextAttempt = "Applies to the next attempt of existing deliveries.";

  return (
    <>
      <form
        noValidate
        aria-label="Destination settings"
        onSubmit={(event) => void handleSubmit(submit)(event)}
        // "Saved" holds until the next edit.
        onChange={() => setNote(null)}
        className="flex flex-col gap-3"
      >
        <DestinationFields
          idPrefix={ID}
          register={register}
          errors={errors}
          readOnly={readOnly || saving !== null}
          notes={{
            url: destination.has_auth_header
              ? `${nextAttempt} The auth header is also sent to a new URL.`
              : nextAttempt,
            timeout: nextAttempt,
            maxAttempts: "A new value applies only to new deliveries.",
          }}
        />
        <AuthHeaderFields
          idPrefix={ID}
          register={register}
          errors={errors}
          editing
          isSet={destination.has_auth_header}
          readOnly={readOnly || saving !== null}
          onRemove={
            destination.has_auth_header
              ? () => {
                  removed.current = false;
                  setRemoveFailure(null);
                  setRemoving(true);
                }
              : undefined
          }
          removeDisabled={busy}
          removeRef={removeButton}
        />
        {failure ? <SubmitFailureBanner failure={failure} unknownMessage={UNKNOWN_SAVE} /> : null}
        <div className="flex flex-wrap items-center gap-2">
          {/* Not `disabled`, which would drop the focus; a second save is ignored. */}
          <WriteButton
            type="submit"
            aria-disabled={busy || undefined}
            className="aria-disabled:opacity-50"
          >
            {saveLabel}
          </WriteButton>
          {isDirty ? (
            <Button
              type="button"
              variant="outline"
              aria-disabled={busy || undefined}
              className="aria-disabled:opacity-50"
              onClick={discard}
            >
              Discard changes
            </Button>
          ) : null}
          <p role="status" className="text-xs text-fg-muted">
            {status}
          </p>
        </div>
      </form>
      <RemoveAuthHeaderDialog
        open={removing}
        onOpenChange={setRemoving}
        pending={writer.pending}
        failure={removeFailure}
        onConfirm={() => void remove()}
        // After removing, the button that opened this is gone.
        onRestoreFocus={() => {
          if (removed.current) setFocus("auth_header.name");
          else removeButton.current?.focus();
        }}
      />
    </>
  );
}
