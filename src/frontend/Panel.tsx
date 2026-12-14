import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

// A mouse click counts where its press began, since after a drag between two openers, such as Cash flow cells, the click lands on their common ancestor; the press is noted outside any panel, since a panel the drag opens starts listening after it.
// The path, unlike the target's ancestors, survives a handler removing the pressed element, such as a button its confirmation replaces.
let pressed: EventTarget[] = [];
document.addEventListener("mousedown", (event) => {
  pressed = event.composedPath();
});

export function Panel({
  className,
  label,
  head,
  actions,
  inAddress = false,
  onClose,
  children,
}: {
  className?: string;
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
      const keeps = (event.detail ? pressed : event.composedPath()).some(
        (node) => node instanceof Element && node.matches(kept),
      );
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
    <aside
      className={className ? `panel ${className}` : "panel"}
      aria-label={label}
    >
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
