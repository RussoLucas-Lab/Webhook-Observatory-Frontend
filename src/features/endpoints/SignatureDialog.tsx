import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { Endpoint } from "@/api/hooks/use-endpoints";
import {
  SIGNATURE_FIELDS,
  signatureSchema,
  toEndpointPatch,
  type SignatureValues,
} from "./endpoint-form";

import { FormField } from "@/components/common/FormField";
import { SettingsDialog, SettingsForm } from "./SettingsDialog";
import { useSettingsSave } from "./use-settings-save";

interface FormProps {
  base: Endpoint;
  onClose: () => void;
  onPending: (pending: boolean) => void;
}

function SignatureForm({ base, onClose, onPending }: FormProps) {
  const { register, handleSubmit, setError, setFocus, formState } = useForm<SignatureValues>({
    resolver: zodResolver(signatureSchema(base)),
    defaultValues: { signature_secret: "", signature_header: base.signature_header },
  });
  const { submit, isPending, failure } = useSettingsSave<SignatureValues>({
    base,
    fields: SIGNATURE_FIELDS,
    setError,
    setFocus,
    onClose,
  });
  const signed = base.has_signature_secret;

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
        id="signature-secret"
        label={signed ? "New secret (optional)" : "Secret"}
        help={
          signed
            ? "Leave it empty to keep the current secret."
            : "The key that the sender signs each webhook with."
        }
        aria-required={signed ? undefined : "true"}
        secret
        error={formState.errors.signature_secret?.message}
        {...register("signature_secret")}
      />
      <FormField
        id="signature-header"
        label="Signature header"
        help="The header that carries the signature."
        error={formState.errors.signature_header?.message}
        {...register("signature_header")}
      />
    </SettingsForm>
  );
}

interface SignatureDialogProps {
  open: boolean;
  /** The endpoint as the dialog was opened; a refetch doesn't change it. */
  base: Endpoint;
  onClose: () => void;
  onRestoreFocus: () => void;
}

export function SignatureDialog({ open, base, onClose, onRestoreFocus }: SignatureDialogProps) {
  const [pending, setPending] = useState(false);
  return (
    <SettingsDialog
      open={open}
      title={base.has_signature_secret ? "Change signature verification" : "Set a signature secret"}
      description="It applies at once: webhooks signed with another secret are rejected with a 401."
      pending={pending}
      onClose={onClose}
      onRestoreFocus={onRestoreFocus}
    >
      <SignatureForm base={base} onClose={onClose} onPending={setPending} />
    </SettingsDialog>
  );
}
