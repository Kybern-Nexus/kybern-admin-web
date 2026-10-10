"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** Native modal supplies focus containment, Escape dismissal, and focus restoration. */
export function Dialog({ open, onClose, title, children, busy = false }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);
  return (
    <dialog ref={ref} className="modal account-dialog" aria-label={title}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
      <div className="modalhead">
        <h2>{title}</h2>
        <button type="button" className="iconbtn" disabled={busy} onClick={onClose} aria-label="Close dialog"><X /></button>
      </div>
      <div className="modalbody" aria-busy={busy}>{children}</div>
    </dialog>
  );
}
