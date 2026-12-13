import { useState } from "react";
import type { Annotation, Category } from "@finance-tracker/shared/contract";
import { errorMessage } from "@finance-tracker/shared/error-message";
import type { Change } from "../App.tsx";
import { byId } from "../by-id.ts";
import { categoryPath, isFolder } from "../category-tree.ts";

type Annotated = {
  id: number;
  annotation: Annotation | null;
  onChange: Change;
};

function useAnnotate({ id, annotation, onChange }: Annotated) {
  const [error, setError] = useState("");
  const annotate = (change: Partial<Annotation>) => {
    setError("");
    onChange((api) =>
      api.transaction.annotate({
        id,
        categoryId: annotation?.categoryId ?? null,
        note: annotation?.note ?? null,
        ...change,
      }),
    ).catch((failure: unknown) => {
      setError(errorMessage(failure));
    });
  };
  const message = error && <p className="field-message invalid">{error}</p>;
  return { annotate, message };
}

// Uncontrolled, keyed by the saved value, so a choice stays on screen until the reload shows it saved.
export function CategorySelect({
  path,
  categories,
  ...annotated
}: Annotated & { path: string | undefined; categories: Category[] }) {
  const { annotate, message } = useAnnotate(annotated);
  const set = annotated.annotation?.categoryId ?? null;
  const byCategory = byId(categories);
  return (
    <>
      <select
        key={String(set)}
        className="input"
        aria-label="Category"
        defaultValue={set ?? ""}
        onChange={(event) => {
          annotate({
            categoryId: event.target.value ? Number(event.target.value) : null,
          });
        }}
      >
        <option value="">
          {set === null ? `${path ?? "None"} · by rules` : "By rules"}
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
      {message}
    </>
  );
}

export function NoteInput(annotated: Annotated) {
  const { annotate, message } = useAnnotate(annotated);
  const note = annotated.annotation?.note ?? "";
  return (
    <>
      <input
        key={note}
        className="input"
        aria-label="Note"
        placeholder="Add a note"
        autoComplete="off"
        defaultValue={note}
        onBlur={(event) => {
          const text = event.target.value.trim();
          if (text !== note) annotate({ note: text || null });
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
      {message}
    </>
  );
}
