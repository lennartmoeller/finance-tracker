import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Check, Pencil, Split as SplitIcon, X } from "lucide-react";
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

type Categories = Map<number | null, Category>;

// The category the rules give, null for none, or undefined where a category set by hand hides it.
type RulesCategory = Category | null | undefined;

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

// Uncontrolled, keyed by the saved value, so a typed note stays on screen until the reload shows it saved.
function NoteField({
  className,
  value,
  onSave,
}: {
  className: string;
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

export function Note({
  className,
  ...annotated
}: Annotated & { className: string }) {
  const { annotate, message } = useAnnotate(annotated);
  return (
    <>
      <NoteField
        className={className}
        value={annotated.annotation?.note ?? null}
        onSave={(note) => {
          annotate({ note });
        }}
      />
      {message}
    </>
  );
}

export function NoteSection(annotated: Annotated) {
  return (
    <section className="panel-section">
      <div className="rows">
        <label className="row">
          <Pencil />
          <Note className="bare" {...annotated} />
        </label>
      </div>
    </section>
  );
}

// A row with its note below its label, and the amount and a remove button at the right, centred on both, as a split or a transfer's side.
export function AmountRow({
  label,
  amount,
  note,
  onRemove,
}: {
  label: ReactNode;
  amount?: ReactNode;
  note?: ReactNode;
  onRemove?: () => void;
}) {
  return (
    <div className="amount-row">
      <div className="amount-row-text">
        {label}
        {note}
      </div>
      {amount ?? <span />}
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
    </div>
  );
}

// The parent path gives way to an ellipsis before the category's own name does.
function PathText({
  categories,
  category,
}: {
  categories: Categories;
  category: Category | null | undefined;
}) {
  if (!category) return <span className="path-text path">None</span>;
  const parent = categories.get(category.parentId);
  return (
    <span className="path-text">
      {parent && (
        <span className="path">{categoryPath(categories, parent)} ›&nbsp;</span>
      )}
      <span>{category.name}</span>
    </span>
  );
}

// Closed, the category; open, a search field over every category without subcategories, whose list floats below the row.
function CategoryField({
  open,
  disabled = false,
  onOpen,
  ...search
}: CategorySearchProps & {
  open: boolean;
  disabled?: boolean;
  onOpen: () => void;
}) {
  const { categories, value, rules } = search;
  const category = value === null ? rules : categories.get(value);
  if (open) return <CategorySearch {...search} />;
  return (
    <button
      type="button"
      className="pick"
      aria-label="Category"
      disabled={disabled}
      onClick={onOpen}
    >
      <CategoryIcon name={categoryIcon(categories, category ?? undefined)} />
      <PathText categories={categories} category={category} />
      {value === null && <span className="by-rules">by rules</span>}
    </button>
  );
}

type CategorySearchProps = {
  categories: Categories;
  list: Category[];
  value: number | null;
  rules: RulesCategory;
  onChoose: (categoryId: number | null) => void;
  onClose: () => void;
};

// The list keeps the field focused when clicked, so a click outside both closes it through the field's blur.
function CategorySearch({
  categories,
  list,
  value,
  rules,
  onChoose,
  onClose,
}: CategorySearchProps) {
  const [typed, setTyped] = useState("");
  const [active, setActive] = useState(0);
  const listed = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    listed.current
      ?.querySelector(".active")
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);
  const search = typed.trim().toLowerCase();
  const current = value === null ? rules : categories.get(value);
  const options: [
    categoryId: number | null,
    icon: string | null,
    text: ReactNode,
  ][] = [
    ...("by rules".includes(search)
      ? ([
          [
            null,
            categoryIcon(categories, rules ?? undefined),
            <>
              By rules
              {rules !== undefined && (
                <span className="path">
                  {" "}
                  · {rules ? categoryPath(categories, rules) : "None"}
                </span>
              )}
            </>,
          ],
        ] satisfies [number | null, string | null, ReactNode][])
      : []),
    ...list
      .filter((category) => !isFolder(list, category))
      .map((category): [Category, string] => [
        category,
        categoryPath(categories, category),
      ])
      .filter(([, path]) => path.toLowerCase().includes(search))
      .sort(([, a], [, b]) => a.localeCompare(b))
      .map(([category]): [number, string | null, ReactNode] => [
        category.id,
        categoryIcon(categories, category),
        <PathText categories={categories} category={category} />,
      ]),
  ];
  return (
    <>
      <label className="pick">
        <CategoryIcon name={categoryIcon(categories, current ?? undefined)} />
        <input
          className="bare"
          aria-label="Category"
          autoFocus
          autoComplete="off"
          spellCheck={false}
          placeholder={current ? categoryPath(categories, current) : "None"}
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            setActive(0);
          }}
          onBlur={onClose}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const step = event.key === "ArrowDown" ? 1 : -1;
              setActive(
                Math.min(Math.max(active + step, 0), options.length - 1),
              );
            }
            const chosen = options[active];
            if (event.key === "Enter" && chosen) onChoose(chosen[0]);
            if (event.key === "Escape") {
              event.stopPropagation();
              onClose();
            }
          }}
        />
      </label>
      <div
        className="category-list"
        ref={listed}
        onMouseDown={(event) => {
          event.preventDefault();
        }}
      >
        <div className="rows">
          {options.length ? (
            options.map(([categoryId, icon, text], index) => (
              <button
                key={String(categoryId)}
                type="button"
                className={index === active ? "row active" : "row"}
                onMouseMove={() => {
                  setActive(index);
                }}
                onClick={() => {
                  onChoose(categoryId);
                }}
              >
                <CategoryIcon name={icon} />
                <span className="grow">{text}</span>
                {categoryId === value && <Check className="check" />}
              </button>
            ))
          ) : (
            <div className="row muted">No category matches.</div>
          )}
        </div>
      </div>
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
      className="bare amount"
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

// A transaction's category, or its splits once split: each change saves at once.
export function CategorySection({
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
  const [picking, setPicking] = useState<number | null>(null);
  const { annotation } = annotated;
  const saved = annotation?.splits ?? [];
  const byCategory = byId(categories);
  const rules =
    rulesCategoryId === undefined
      ? undefined
      : (byCategory.get(rulesCategoryId) ?? null);
  const field = (
    index: number,
    categoryId: number | null,
    onChoose: (categoryId: number | null) => void,
    disabled = false,
  ) => (
    <CategoryField
      categories={byCategory}
      list={categories}
      value={categoryId}
      rules={rules}
      open={picking === index}
      disabled={disabled}
      onOpen={() => {
        setPicking(index);
      }}
      onClose={() => {
        setPicking(null);
      }}
      onChoose={(chosen) => {
        setPicking(null);
        if (chosen !== categoryId) onChoose(chosen);
      }}
    />
  );
  const addButton = (
    <button
      type="button"
      className="row muted"
      onClick={() => {
        setPicking(null);
        setAdding(true);
      }}
    >
      <SplitIcon />
      Add split
    </button>
  );
  const section = (rows: ReactNode) => (
    <section className="panel-section">
      <div className="rows">{rows}</div>
      {message}
    </section>
  );

  if (!saved.length && !adding) {
    const own = annotation?.categoryId ?? null;
    return section(
      <>
        <AmountRow
          label={field(0, own, (categoryId) => {
            annotate({ categoryId });
          })}
        />
        {addButton}
      </>,
    );
  }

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
  const note = (split: Split, onSave: (note: string | null) => void) =>
    saved.length > 0 && (
      <NoteField
        className="bare note-line"
        value={split.note}
        onSave={onSave}
      />
    );
  return section(
    <>
      <AmountRow
        label={field(
          0,
          first.categoryId,
          (categoryId) => {
            annotate({ splits: [{ ...first, categoryId }, ...others] });
          },
          !saved.length,
        )}
        amount={
          <span
            className="amount rest"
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
        <AmountRow
          key={index}
          label={field(index + 1, split.categoryId, (categoryId) => {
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
        <AmountRow
          label={
            <span className="pick">
              <span className="logo">
                <SplitIcon />
              </span>
              <span className="path">Add split</span>
            </span>
          }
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
        addButton
      )}
    </>,
  );
}
