"use client";

import { createContext, useContext, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

const DialogCtx = createContext<{ close: () => void }>({ close: () => {} });

/** Lets a form rendered inside a custom <Modal> close it via useDialog(). */
export function DialogScope({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return <DialogCtx.Provider value={{ close: onClose }}>{children}</DialogCtx.Provider>;
}

/** Forms inside a <DialogButton> call this to close the dialog after saving. */
export function useDialog() {
  return useContext(DialogCtx);
}

/**
 * A button that opens its children (usually a form) in a modal.
 * kind="add"  → gold "+ Label" button
 * kind="edit" → small pencil icon button
 */
export function DialogButton({
  title,
  label,
  kind = "add",
  size = "md",
  children,
  modalSize = "md",
}: {
  title: string;
  label?: string;
  kind?: "add" | "edit" | "outline";
  size?: "sm" | "md";
  children: React.ReactNode;
  modalSize?: "sm" | "md" | "lg";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {kind === "edit" ? (
        <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label={label ?? title}>
          <Pencil className="h-4 w-4" />
        </Button>
      ) : (
        <Button variant={kind === "outline" ? "outline" : "primary"} size={size} onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> {label ?? title}
        </Button>
      )}
      <Modal open={open} onOpenChange={setOpen} title={title} size={modalSize}>
        <DialogCtx.Provider value={{ close: () => setOpen(false) }}>{open && children}</DialogCtx.Provider>
      </Modal>
    </>
  );
}
