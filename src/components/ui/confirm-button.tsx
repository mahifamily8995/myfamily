"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button, type ButtonProps } from "./button";
import { Modal } from "./modal";
import { FormError } from "./form";
import type { ActionResult } from "@/lib/utils";

/**
 * A button that asks for confirmation, then runs a server action.
 * Defaults to a small red "delete" icon button.
 */
export function ConfirmButton({
  action,
  title = "Delete this item?",
  message = "This cannot be undone.",
  confirmLabel = "Delete",
  children,
  variant = "ghost",
  size = "icon",
  className,
  onDone,
}: {
  action: () => Promise<ActionResult<unknown>>;
  title?: string;
  message?: string;
  confirmLabel?: string;
  children?: React.ReactNode;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
  onDone?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={className ?? (children ? undefined : "text-red-600 hover:bg-red-50")}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        aria-label={typeof children === "string" ? children : confirmLabel}
      >
        {children ?? <Trash2 className="h-4 w-4" />}
      </Button>
      <Modal open={open} onOpenChange={setOpen} title={title} size="sm">
        <p className="text-sm text-slate-600">{message}</p>
        <FormError message={error} />
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={pending}
            onClick={() =>
              startTransition(async () => {
                const res = await action();
                if (res.ok) {
                  setOpen(false);
                  onDone?.();
                  router.refresh();
                } else {
                  setError(res.error);
                }
              })
            }
          >
            {confirmLabel}
          </Button>
        </div>
      </Modal>
    </>
  );
}
