import { useRef, useState } from "react";
import { CopyButton } from "@/components/common/CopyButton";
import { Banner } from "@/components/common/Banner";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { curlExample } from "./curl-example";

/** What the create response alone has, kept only while this dialog is open. */
export interface IssuedEndpoint {
  url: string;
  token: string;
  /** Set when the endpoint has a secret. */
  signatureHeader: string | null;
}

interface SecretValueProps {
  id: string;
  label: string;
  value: string;
  copyLabel: string;
  copyRef?: React.Ref<HTMLButtonElement>;
  onCopy: (result: "copied" | "failed") => void;
}

/** Complete and selectable: without a clipboard, copying by hand is the only way. */
function SecretValue({ id, label, value, copyLabel, copyRef, onCopy }: SecretValueProps) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-xs text-fg-muted">
        {label}
      </Label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          readOnly
          value={value}
          onFocus={(event) => event.target.select()}
          className="min-w-0 flex-1 font-mono text-xs"
        />
        <CopyButton ref={copyRef} value={value} label={copyLabel} onResult={onCopy} />
      </div>
    </div>
  );
}

function Contents({
  issued,
  copyUrlRef,
  onDone,
}: {
  issued: IssuedEndpoint;
  copyUrlRef: React.Ref<HTMLButtonElement>;
  onDone: () => void;
}) {
  const [copyFailed, setCopyFailed] = useState(false);
  const onCopy = (result: "copied" | "failed") => setCopyFailed(result === "failed");
  const example = curlExample({ url: issued.url, signatureHeader: issued.signatureHeader });

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Copy your ingest URL</AlertDialogTitle>
        <AlertDialogDescription className="sr-only">
          The ingest URL and the token of the new endpoint.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <div className="flex min-w-0 flex-col gap-3">
        <Banner variant="warning">This token will never be shown again. Store it now.</Banner>
        <SecretValue
          id="issued-url"
          label="Ingest URL"
          value={issued.url}
          copyLabel="Copy ingest URL"
          copyRef={copyUrlRef}
          onCopy={onCopy}
        />
        <SecretValue
          id="issued-token"
          label="Token"
          value={issued.token}
          copyLabel="Copy token"
          onCopy={onCopy}
        />
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-fg-muted">Try it</p>
            <CopyButton value={example} label="Copy curl example" onResult={onCopy} />
          </div>
          <pre className="rounded-md border border-border-subtle bg-background p-2.5 font-mono text-xs break-all whitespace-pre-wrap text-fg-secondary">
            {example}
          </pre>
        </div>
        {copyFailed ? (
          <p role="alert" className="text-xs text-status-dead">
            Copying failed. Select the text and copy it by hand.
          </p>
        ) : null}
      </div>
      <AlertDialogFooter>
        <Button onClick={onDone}>I&apos;ve copied it</Button>
      </AlertDialogFooter>
    </>
  );
}

interface OneTimeUrlDialogProps {
  issued: IssuedEndpoint | null;
  onDone: () => void;
  onRestoreFocus: () => void;
}

/** Closes only with "I've copied it": the URL can't be shown again. */
export function OneTimeUrlDialog({ issued, onDone, onRestoreFocus }: OneTimeUrlDialogProps) {
  const copyUrlRef = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog open={issued !== null}>
      <AlertDialogContent
        // Not on "I've copied it": the Enter that sent the form must not be able to close this.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          copyUrlRef.current?.focus();
        }}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
        className="max-h-[calc(100vh-2rem)] overflow-y-auto data-[size=default]:sm:max-w-[560px]"
      >
        {issued ? <Contents issued={issued} copyUrlRef={copyUrlRef} onDone={onDone} /> : null}
      </AlertDialogContent>
    </AlertDialog>
  );
}
