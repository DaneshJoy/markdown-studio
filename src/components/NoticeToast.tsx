import { AlertTriangle, Info, X } from "lucide-react";
import { dismissNotice } from "../app/notify";
import { useAppStore } from "../app/store";

export function NoticeToast() {
  const notice = useAppStore((state) => state.notice);
  if (!notice) return null;
  return (
    <div className="ms-toast" data-kind={notice.kind} role={notice.kind === "error" ? "alert" : "status"} aria-live={notice.kind === "error" ? "assertive" : "polite"}>
      {notice.kind === "error" ? <AlertTriangle size={16} aria-hidden="true" /> : <Info size={16} aria-hidden="true" />}
      <span className="ms-toast-message">{notice.message}</span>
      <button type="button" className="ms-toast-close" aria-label="Dismiss notification" onClick={() => dismissNotice()}>
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
