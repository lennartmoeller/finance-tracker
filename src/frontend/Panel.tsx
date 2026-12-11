import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

export function Panel({
  label,
  head,
  actions,
  onClose,
  children,
}: {
  label: string;
  head: ReactNode;
  actions?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    addEventListener("keydown", close);
    return () => {
      removeEventListener("keydown", close);
    };
  }, [onClose]);

  return (
    <aside className="panel" aria-label={label}>
      <div className="panel-head">
        {head}
        <div className="panel-buttons">
          {actions}
          <button className="icon-button" aria-label="Close" onClick={onClose}>
            <X />
          </button>
        </div>
      </div>
      {children}
    </aside>
  );
}
