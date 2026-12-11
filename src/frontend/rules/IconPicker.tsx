import { Suspense, use, useState } from "react";
import { X } from "lucide-react";
import { CategoryIcon, loadIcons } from "../CategoryIcon.tsx";

const words = (name: string) => name.replace(/\B(?=[A-Z])/g, " ").toLowerCase();

function IconGrid({
  search,
  value,
  onChange,
}: {
  search: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const icons = use(loadIcons());
  const query = search.trim().toLowerCase();
  const names = Object.keys(icons).filter((name) =>
    words(name).includes(query),
  );
  return (
    <div className="icon-grid">
      {names.length === 0 && <p className="rules-none">No icon matches.</p>}
      {names.map((name) => {
        const Icon = icons[name];
        return (
          Icon && (
            <button
              key={name}
              type="button"
              className="icon-button"
              title={words(name)}
              aria-label={words(name)}
              aria-pressed={name === value}
              onClick={() => {
                onChange(name);
              }}
            >
              <Icon />
            </button>
          )
        );
      })}
    </div>
  );
}

export function IconPicker({
  id,
  value,
  inherited,
  onChange,
}: {
  id: string;
  value: string;
  inherited: string | null;
  onChange: (value: string) => void;
}) {
  const [search, setSearch] = useState("");
  return (
    <>
      <div
        className={value ? "input icon-search" : "input icon-search inherited"}
      >
        <CategoryIcon name={value || inherited} />
        <input
          id={id}
          autoComplete="off"
          spellCheck={false}
          placeholder="Search icons"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
          }}
        />
        {value && (
          <button
            type="button"
            className="icon-button"
            aria-label="Remove icon"
            onClick={() => {
              onChange("");
            }}
          >
            <X />
          </button>
        )}
      </div>
      <Suspense fallback={<div className="icon-grid" />}>
        <IconGrid search={search} value={value} onChange={onChange} />
      </Suspense>
    </>
  );
}
