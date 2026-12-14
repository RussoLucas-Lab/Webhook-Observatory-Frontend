import { useRef, useState, type RefObject } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { useCreateProject } from "@/api/hooks/use-projects";
import { readSubmitError, type SubmitFailure } from "@/api/submit-error";
import { SubmitFailureBanner } from "@/components/common/FormErrors";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ProjectFields } from "./ProjectFields";
import {
  PROJECT_FIELDS,
  projectSchema,
  toProjectCreate,
  type ProjectFormValues,
} from "./project-form";

interface NewProjectDialogProps {
  open: boolean;
  onClose: () => void;
  /** Radix only restores focus to a `DialogTrigger`; this dialog has none. */
  openerRef: RefObject<HTMLElement | null>;
}

export function NewProjectDialog({ open, onClose, openerRef }: NewProjectDialogProps) {
  const navigate = useNavigate();
  const create = useCreateProject();
  const [failure, setFailure] = useState<SubmitFailure | null>(null);
  // `isPending` only flips after a render: a double click would create two projects.
  const inFlight = useRef(false);
  const { register, handleSubmit, setError, setFocus, reset, formState } =
    useForm<ProjectFormValues>({
      resolver: zodResolver(projectSchema),
      defaultValues: { name: "", description: "" },
    });

  function close() {
    reset();
    setFailure(null);
    onClose();
  }

  function submit(values: ProjectFormValues) {
    if (inFlight.current) return;
    inFlight.current = true;
    setFailure(null);
    create.mutate(toProjectCreate(values), {
      onSuccess: (project) => {
        close();
        void navigate(`/projects/${project.id}`);
      },
      onError: (error) => {
        const result = readSubmitError(error, setError, PROJECT_FIELDS);
        setFailure(result.failure);
        if (result.focus) setFocus(result.focus);
      },
      onSettled: () => {
        inFlight.current = false;
      },
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Escape and the X must not abandon a request in flight.
        if (!next && !create.isPending && !inFlight.current) close();
      }}
    >
      <DialogContent
        showCloseButton={!create.isPending}
        // A stray click would throw away what was typed.
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          openerRef.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>New project</DialogTitle>
          <DialogDescription>Groups endpoints and the destinations they feed.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(event) => void handleSubmit(submit)(event)}
          className="flex flex-col gap-3"
        >
          <ProjectFields idPrefix="new-project" register={register} errors={formState.errors} />
          {failure ? (
            <SubmitFailureBanner
              failure={failure}
              unknownMessage="The project may or may not have been created. Check the list before trying again."
            />
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={create.isPending} onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? "Creating…" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
