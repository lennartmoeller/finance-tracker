import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

export function Panel({
  label,
  head,
  actions,
  inAddress = false,
  onClose,
  children,
}: {
  label: string;
  head: ReactNode;
  actions?: ReactNode;
  inAddress?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    // A link beside a panel kept in the address leads to an address without it, so closing as well would add a second history entry.
    const kept = inAddress
      ? ".panel, [data-opens-panel], a[href]"
      : ".panel, [data-opens-panel]";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const closeOnClickOutside = (event: MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      // The path, unlike the target's ancestors, survives a handler removing the clicked element, such as a button its confirmation replaces.
      const keeps = event
        .composedPath()
        .some((node) => node instanceof Element && node.matches(kept));
      if (!keeps) onClose();
    };
    addEventListener("keydown", closeOnEscape);
    document.addEventListener("click", closeOnClickOutside);
    return () => {
      removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("click", closeOnClickOutside);
    };
  }, [inAddress, onClose]);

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
