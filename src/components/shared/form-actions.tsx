"use client";

import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form";
import { useDialog } from "./dialog-button";

/** Error message + Cancel / Save buttons at the bottom of a dialog form. */
export function FormActions({
  error,
  pending,
  submitLabel = "Save",
}: {
  error?: string | null;
  pending?: boolean;
  submitLabel?: string;
}) {
  const { close } = useDialog();
  return (
    <div className="space-y-3 pt-1">
      <FormError message={error} />
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={close}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
