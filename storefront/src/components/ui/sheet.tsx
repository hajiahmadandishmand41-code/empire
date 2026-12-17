"use client";

import { useLayoutEffect, useRef, type KeyboardEventHandler, type ReactNode } from "react";
import { useLocale } from "@/components/locale-provider";
import { Icon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";

type ModalProps = { open: boolean; onClose: () => void; title: string; children: ReactNode };

/** Use the top layer for focus trapping, background inertness and Escape. Close
 * before detaching the dialog so the browser can return focus to its trigger. */
export function Modal({ open, onClose, title, className, children, onKeyDown }: ModalProps & {
  className: string; onKeyDown?: KeyboardEventHandler<HTMLDialogElement>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const trigger = document.activeElement;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
      // React can detach the node before close() restores focus on its own.
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  return (
    <dialog
      ref={ref} aria-label={title} onKeyDown={onKeyDown}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className={cx("fixed inset-0 max-h-none bg-white text-ink shadow-pop backdrop:bg-jade-950/50", className)}
    >
      {children}
    </dialog>
  );
}

export function Sheet({ open, onClose, title, children, side = "start" }: ModalProps & { side?: "start" | "end" }) {
  const { t } = useLocale();
  return (
    <Modal open={open} onClose={onClose} title={title}
      className={cx("my-0 h-dvh w-[92vw] max-w-sm", side === "start" ? "ms-0 me-auto" : "ms-auto me-0")}>
      <div className="flex h-full animate-rise flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-line py-2.5 ps-5 pe-3">
          <h2 className="truncate text-lg font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-paper-deep" aria-label={t("close")}>
            <Icon name="close" className="size-6" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">{children}</div>
      </div>
    </Modal>
  );
}
