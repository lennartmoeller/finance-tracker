import { useState, type ReactNode } from "react";
import { Plus, Split as SplitIcon, X } from "lucide-react";
import type {
  Annotation,
  Category,
  Split,
} from "@finance-tracker/shared/contract";
import { decimalSum, negated } from "@finance-tracker/shared/decimal";
import { errorMessage } from "@finance-tracker/shared/error-message";
import type { Change } from "../App.tsx";
import { byId } from "../by-id.ts";
import { CategoryIcon, categoryIcon } from "../CategoryIcon.tsx";
import { categoryPath, isFolder } from "../category-tree.ts";
import { formatMoneyInput, parseMoneyInput } from "../format.ts";

type Annotated = {
  id: number;
  annotation: Annotation | null;
  onChange: Change;
};

// The path of the category the rules give, null for none, or undefined where a category set by hand hides it.
type Rules = string | null | undefined;

function useAnnotate({ id, annotation, onChange }: Annotated) {
  const [error, setError] = useState("");
  const annotate = (change: Partial<Annotation>) => {
    setError("");
    onChange((api) =>
      api.transaction.annotate({
        id,
        categoryId: annotation?.categoryId ?? null,
        note: annotation?.note ?? null,
        splits: annotation?.splits ?? [],
        ...change,
      }),
    ).catch((failure: unknown) => {
      setError(errorMessage(failure));
    });
  };
  const message = error && <p className="field-message invalid">{error}</p>;
  return { annotate, setError, message };
}

// Uncontrolled, keyed by the saved value, so a choice stays on screen until the reload shows it saved.
function CategoryChoice({
  className = "input",
  disabled = false,
  value,
  rules,
  categories,
  onChoose,
}: {
  className?: string;
  disabled?: boolean;
  value: number | null;
  rules: Rules;
  categories: Category[];
  onChoose: (categoryId: number | null) => void;
}) {
  const byCategory = byId(categories);
  return (
    <select
      key={String(value)}
      className={className}
      aria-label="Category"
      disabled={disabled}
      defaultValue={value ?? ""}
      onChange={(event) => {
        onChoose(event.target.value ? Number(event.target.value) : null);
      }}
    >
      <option value="">
        {value === null && rules !== undefined
          ? `${rules ?? "None"} · by rules`
          : "By rules"}
      </option>
      {categories
        .filter((category) => !isFolder(categories, category))
        .map((category): [number, string] => [
          category.id,
          categoryPath(byCategory, category),
        ])
        .sort(([, a], [, b]) => a.localeCompare(b))
        .map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
    </select>
  );
}

function NoteField({
  className = "input",
  value,
  onSave,
}: {
  className?: string;
  value: string | null;
  onSave: (note: string | null) => void;
}) {
  const note = value ?? "";
  return (
    <input
      key={note}
      className={className}
      aria-label="Note"
      placeholder="Add a note"
      autoComplete="off"
      defaultValue={note}
      onBlur={(event) => {
        const text = event.target.value.trim();
        if (text !== note) onSave(text || null);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}

export function CategorySelect({
  path,
  categories,
  ...annotated
}: Annotated & { path: string | undefined; categories: Category[] }) {
  const { annotate, message } = useAnnotate(annotated);
  const set = annotated.annotation?.categoryId ?? null;
  return (
    <>
      <CategoryChoice
        value={set}
        rules={set === null ? (path ?? null) : undefined}
        categories={categories}
        onChoose={(categoryId) => {
          annotate({ categoryId });
        }}
      />
      {message}
    </>
  );
}

export function NoteInput(annotated: Annotated) {
  const { annotate, message } = useAnnotate(annotated);
  return (
    <>
      <NoteField
        value={annotated.annotation?.note ?? null}
        onSave={(note) => {
          annotate({ note });
        }}
      />
      {message}
    </>
  );
}

const amountMessage = "Write an amount in euros, such as -50,00.";

// Keyed by the saved amount, so a typed amount stays on screen until the reload shows it saved.
function AmountField({
  value,
  label,
  onSave,
  onCancel,
}: {
  value: string | null;
  label: string;
  onSave: (amount: string | undefined) => void;
  onCancel?: () => void;
}) {
  const text = value === null ? "" : formatMoneyInput(value);
  return (
    <input
      key={text}
      className="bare split-amount"
      aria-label={label}
      placeholder="0,00"
      autoComplete="off"
      autoFocus={value === null}
      defaultValue={text}
      onBlur={(event) => {
        const typed = event.target.value.trim();
        if (!typed) onCancel?.();
        else if (typed !== text) onSave(parseMoneyInput(typed));
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape" && onCancel) {
          event.stopPropagation();
          onCancel();
        }
      }}
    />
  );
}

function SplitRow({
  icon,
  category,
  amount,
  note,
  onRemove,
}: {
  icon: string | null;
  category: ReactNode;
  amount: ReactNode;
  note?: ReactNode;
  onRemove?: () => void;
}) {
  return (
    <div className="split-row">
      <span className="named">
        <CategoryIcon name={icon} />
        {category}
      </span>
      {amount}
      {onRemove ? (
        <button
          type="button"
          className="split-remove"
          title="Remove split"
          aria-label="Remove split"
          onClick={onRemove}
        >
          <X />
        </button>
      ) : (
        <span />
      )}
      {note}
    </div>
  );
}

export function SplitSection({
  amount,
  rulesCategoryId,
  categories,
  ...annotated
}: Annotated & {
  amount: string;
  // The category the rules give, or undefined where a category set by hand hides it.
  rulesCategoryId: number | null | undefined;
  categories: Category[];
}) {
  const { annotate, setError, message } = useAnnotate(annotated);
  const [adding, setAdding] = useState(false);
  const { annotation } = annotated;
  const saved = annotation?.splits ?? [];
  const byCategory = byId(categories);
  const rulesCategory =
    rulesCategoryId === undefined ? undefined : byCategory.get(rulesCategoryId);
  const rules =
    rulesCategoryId === undefined
      ? undefined
      : rulesCategory
        ? categoryPath(byCategory, rulesCategory)
        : null;
  const iconOf = (categoryId: number | null) =>
    categoryIcon(
      byCategory,
      categoryId === null ? rulesCategory : byCategory.get(categoryId),
    );
  const addButton = (label: string, icon: ReactNode) => (
    <button
      type="button"
      className="split-add named"
      onClick={() => {
        setAdding(true);
      }}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
  if (!saved.length && !adding)
    return (
      <section className="panel-section split-section">
        <div className="split-rows">{addButton("Split", <SplitIcon />)}</div>
      </section>
    );

  const first: Split = saved[0] ?? {
    amount,
    categoryId: annotation?.categoryId ?? null,
    note: null,
  };
  const others = saved.slice(1);
  const restOf = (next: Split[]) =>
    decimalSum([amount, ...next.map((split) => negated(split.amount))]);
  // Gives the first split the rest of the amount, or undoes the split once no other is left.
  const save = (next: Split[]) => {
    if (!next.length) {
      annotate({ categoryId: first.categoryId, splits: [] });
      return true;
    }
    const rest = restOf(next);
    if (Number(rest) === 0) {
      setError("The first split would be 0,00 €.");
      return false;
    }
    annotate({
      categoryId: null,
      splits: [{ ...first, amount: rest }, ...next],
    });
    return true;
  };
  const changed = (index: number, change: Partial<Split>) =>
    others.map((split, other) =>
      other === index ? { ...split, ...change } : split,
    );
  const saveAmount = (
    typed: string | undefined,
    next: (amount: string) => Split[],
  ) => {
    if (typed !== undefined) return save(next(typed));
    setError(amountMessage);
    return false;
  };
  const choice = (
    split: Split,
    onChoose: (categoryId: number | null) => void,
  ) => (
    <CategoryChoice
      className="bare"
      disabled={!saved.length}
      value={split.categoryId}
      rules={rules}
      categories={categories}
      onChoose={onChoose}
    />
  );
  const note = (split: Split, onSave: (note: string | null) => void) =>
    saved.length > 0 && (
      <NoteField
        className="bare split-note"
        value={split.note}
        onSave={onSave}
      />
    );

  return (
    <section className="panel-section split-section">
      <h3>Splits</h3>
      <div className="split-rows">
        <SplitRow
          icon={iconOf(first.categoryId)}
          category={choice(first, (categoryId) => {
            annotate({ splits: [{ ...first, categoryId }, ...others] });
          })}
          amount={
            <span
              className="split-rest"
              title="The rest of the transaction's amount"
            >
              {formatMoneyInput(restOf(others))}
            </span>
          }
          note={note(first, (note) => {
            annotate({ splits: [{ ...first, note }, ...others] });
          })}
        />
        {others.map((split, index) => (
          <SplitRow
            key={index}
            icon={iconOf(split.categoryId)}
            category={choice(split, (categoryId) => {
              save(changed(index, { categoryId }));
            })}
            amount={
              <AmountField
                value={split.amount}
                label="Amount"
                onSave={(typed) => {
                  saveAmount(typed, (amount) => changed(index, { amount }));
                }}
              />
            }
            note={note(split, (note) => {
              save(changed(index, { note }));
            })}
            onRemove={() => {
              save(others.filter((_, other) => other !== index));
            }}
          />
        ))}
        {adding ? (
          <SplitRow
            icon={null}
            category={<span className="split-new">New split</span>}
            amount={
              <AmountField
                value={null}
                label="Amount to split off"
                onSave={(typed) => {
                  if (
                    saveAmount(typed, (amount) => [
                      ...others,
                      { amount, categoryId: null, note: null },
                    ])
                  )
                    setAdding(false);
                }}
                onCancel={() => {
                  setError("");
                  setAdding(false);
                }}
              />
            }
          />
        ) : (
          addButton("Add split", <Plus />)
        )}
      </div>
      {message}
    </section>
  );
}
