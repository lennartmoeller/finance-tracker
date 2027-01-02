import { useState } from "react";
import type { Settings } from "@finance-tracker/shared/contract";
import type { Change } from "../App.tsx";
import { useAction } from "../action.ts";
import { Field } from "../Field.tsx";
import { formatDate, parseDateInput } from "../format.ts";

export function TransactionsStart({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: Change;
}) {
  const [start, setStart] = useState(
    settings.transactionsStart === null
      ? ""
      : formatDate(settings.transactionsStart),
  );
  const { busy, error, run } = useAction();
  const parsedStart = start.trim() ? parseDateInput(start) : null;
  const changed = parsedStart !== settings.transactionsStart;

  return (
    <form
      className="edit-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (parsedStart !== undefined)
          void run(() =>
            onChange((api) =>
              api.settings.update({ transactionsStart: parsedStart }),
            ),
          );
      }}
    >
      <Field
        id="transactions-start"
        label="Transactions begin on"
        message={
          parsedStart === undefined
            ? "Write a date such as 01.01.2024."
            : "Lists and charts begin on this day, while balances and gains still count every transaction. Empty shows all."
        }
        invalid={parsedStart === undefined}
      >
        <input
          className="input"
          id="transactions-start"
          autoComplete="off"
          inputMode="numeric"
          placeholder="None"
          value={start}
          onChange={(event) => {
            setStart(event.target.value);
          }}
        />
      </Field>
      <div className="edit-actions">
        <button
          className="button primary"
          disabled={!changed || parsedStart === undefined || busy}
        >
          Save
        </button>
      </div>
      {error && (
        <p className="edit-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
