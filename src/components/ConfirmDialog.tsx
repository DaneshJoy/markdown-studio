import { useEffect, useRef } from "react";
import { AlertTriangle, Info } from "lucide-react";
import { cancelDialog, resolveDialog } from "../app/dialogs";
import { useAppStore } from "../app/store";

export function ConfirmDialog() {
  const dialog = useAppStore((state) => state.dialog);
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        cancelDialog();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [dialog]);

  useEffect(() => {
    if (!dialog) return;
    const timer = window.setTimeout(() => cancelRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [dialog?.id]);

  if (!dialog) return null;
  const danger = dialog.tone === "danger";

  return (
    <div
      className="ms-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) cancelDialog();
      }}
    >
      <div className="ms-modal" data-size="sm" role="alertdialog" aria-modal="true" aria-labelledby={`dialog-title-${dialog.id}`}>
        <div className="ms-modal-header">
          <span className="ms-dialog-icon" data-tone={danger ? "danger" : undefined}>
            {danger ? <AlertTriangle size={18} aria-hidden="true" /> : <Info size={18} aria-hidden="true" />}
          </span>
          <h2 className="ms-modal-title" id={`dialog-title-${dialog.id}`}>
            {dialog.title}
          </h2>
        </div>
        <div className="ms-modal-body">
          <p className="ms-dialog-message">{dialog.message}</p>
          {dialog.detail ? (
            <p className="ms-dialog-detail" data-path={dialog.detailIsPath ? "true" : undefined}>
              {dialog.detail}
            </p>
          ) : null}
        </div>
        <div className="ms-modal-footer">
          {dialog.buttons.map((button) => {
            const isCancel = button.id === dialog.cancelId;
            return (
              <button
                key={button.id}
                ref={isCancel ? cancelRef : undefined}
                type="button"
                className="ms-btn"
                data-variant={button.variant}
                onClick={() => resolveDialog(dialog.id, button.id)}
              >
                {button.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
