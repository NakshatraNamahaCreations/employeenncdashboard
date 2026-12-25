import { useEffect } from "react";
import { createPortal } from "react-dom";

export default function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  // rendered on <body>, so a popup opened from the top bar (which has a blur filter) is not trapped inside it
  return createPortal(
    <div className="scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal${wide ? " modal-wide" : ""}`} role="dialog" aria-modal="true">
        <div className="mh"><b>{title}</b><button type="button" onClick={onClose} aria-label="Close">×</button></div>
        <div className="mb">{children}</div>
      </div>
    </div>,
    document.body
  );
}
