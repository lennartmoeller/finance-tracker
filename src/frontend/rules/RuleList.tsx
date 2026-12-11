import type { ReactNode } from "react";
import type { Rule, RuleInput } from "@finance-tracker/shared/contract";
import type { Change, Data } from "../App.tsx";
import { byId } from "../by-id.ts";
import { formatCount } from "../format.ts";
import { RuleChip } from "../RuleChip.tsx";
import { TransactionsLink } from "../TransactionsLink.tsx";

type Owner = { id: number; name: string; rules: Rule[] };

export type OwnerPanelProps<O extends Owner> = {
  owner: O | undefined;
  name: string;
  rules: RuleInput[];
  data: Data;
  onChange: Change;
  onClose: () => void;
  onCreated: ((id: number) => void) | undefined;
};

export type Kind<O extends Owner> = {
  noun: "brand" | "category";
  rows: (data: Data) => [owner: O, depth: number, folder: boolean][];
  name: (owner: O, data: Data) => ReactNode;
  filters: (owner: O, data: Data) => Record<string, string>;
  counts: (data: Data) => Map<number | null, number>;
  intro: ReactNode;
  OwnerPanel: (props: OwnerPanelProps<O>) => ReactNode;
};

export const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name);

export type Editing =
  { id?: number; name?: string; rules?: RuleInput[] } | undefined;

export function RuleList<O extends Owner>({
  kind,
  data,
  editing,
  onEdit,
  onChange,
  onCreated,
  children,
}: {
  kind: Kind<O>;
  data: Data;
  editing: Editing;
  onEdit: (editing: Editing) => void;
  onChange: Change;
  onCreated?: (id: number) => void;
  children?: ReactNode;
}) {
  const brands = byId(data.brands);
  const counts = kind.counts(data);
  const rows = kind.rows(data);
  const edited = rows.find(([owner]) => owner.id === editing?.id)?.[0];

  return (
    <>
      {children ||
        (rows.length ? (
          <div className="scroll owners">
            {rows.map(([owner, depth, folder]) => (
              <div key={owner.id} className={folder ? "owner folder" : "owner"}>
                <button
                  className="owner-name stretched"
                  style={{ paddingLeft: depth * 20 }}
                  aria-pressed={owner === edited}
                  onClick={() => {
                    onEdit({ id: owner.id });
                  }}
                >
                  <span>{kind.name(owner, data)}</span>
                </button>
                <span className="rule-chips">
                  {owner.rules.map((rule) => (
                    <RuleChip key={rule.id} rule={rule} brands={brands} />
                  ))}
                </span>
                <span className="owner-count">
                  {formatCount(counts.get(owner.id) ?? 0)}
                </span>
                <TransactionsLink
                  filters={kind.filters(owner, data)}
                  className="icon-button"
                />
              </div>
            ))}
          </div>
        ) : (
          kind.intro
        ))}
      {editing && (
        <kind.OwnerPanel
          key={edited?.id ?? "new"}
          owner={edited}
          name={editing.name ?? ""}
          rules={edited?.rules ?? editing.rules ?? []}
          data={data}
          onChange={onChange}
          onClose={() => {
            onEdit(undefined);
          }}
          onCreated={onCreated}
        />
      )}
    </>
  );
}
