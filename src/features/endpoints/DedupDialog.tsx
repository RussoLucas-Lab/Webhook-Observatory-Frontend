import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { Endpoint } from "@/api/hooks/use-endpoints";
import { FormField } from "@/components/common/FormField";
import { DEDUP_FIELDS, dedupSchema, toEndpointPatch, type DedupValues } from "./endpoint-form";
import { SettingsDialog, SettingsForm } from "./SettingsDialog";
import { useSettingsSave } from "./use-settings-save";

interface FormProps {
  base: Endpoint;
  onClose: () => void;
  onPending: (pending: boolean) => void;
}

function DedupForm({ base, onClose, onPending }: FormProps) {
  const { register, handleSubmit, setError, setFocus, formState } = useForm<DedupValues>({
    resolver: zodResolver(dedupSchema(base)),
    defaultValues: { event_id_header: base.event_id_header ?? "" },
  });
  const { submit, isPending, failure } = useSettingsSave<DedupValues>({
    base,
    fields: DEDUP_FIELDS,
    setError,
    setFocus,
    onClose,
  });

  return (
    <SettingsForm
      failure={failure}
      pending={isPending}
      onCancel={onClose}
      onSubmit={(event) =>
        void handleSubmit(async (values) => {
          onPending(true);
          await submit(toEndpointPatch(base, values));
          onPending(false);
        })(event)
      }
    >
      <FormField
        id="dedup-header"
        label="Event id header"
        help="Leave it empty to turn deduplication off. Headers such as Authorization can't be used."
        error={formState.errors.event_id_header?.message}
        {...register("event_id_header")}
      />
    </SettingsForm>
  );
}

interface DedupDialogProps {
  open: boolean;
  /** The endpoint as the dialog was opened; a refetch doesn't change it. */
  base: Endpoint;
  onClose: () => void;
  onRestoreFocus: () => void;
}

export function DedupDialog({ open, base, onClose, onRestoreFocus }: DedupDialogProps) {
  const [pending, setPending] = useState(false);
  return (
    <SettingsDialog
      open={open}
      title="Change deduplication"
      description="A repeated id on this endpoint is answered with a success and stored once."
      pending={pending}
      onClose={onClose}
      onRestoreFocus={onRestoreFocus}
    >
      <DedupForm base={base} onClose={onClose} onPending={setPending} />
    </SettingsDialog>
  );
}
