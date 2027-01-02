import { useState } from "react";
import type { Change } from "../App.tsx";
import { useAction } from "../action.ts";
import { Field } from "../Field.tsx";

export function CurrentPassword({
  onChange,
  onCorrect,
}: {
  onChange: Change;
  onCorrect: (currentPassword: string) => void;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const { busy, error, run } = useAction();

  return (
    <form
      className="edit-form"
      onSubmit={(event) => {
        event.preventDefault();
        void run(async () => {
          await onChange((api) => api.password.check({ currentPassword }));
          onCorrect(currentPassword);
        });
      }}
    >
      <Field id="current-password" label="Current password">
        <input
          className="input"
          id="current-password"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event) => {
            setCurrentPassword(event.target.value);
          }}
        />
      </Field>
      <div className="edit-actions">
        <button className="button primary" disabled={!currentPassword || busy}>
          Continue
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
