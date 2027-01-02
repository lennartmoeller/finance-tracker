import { useState } from "react";
import { CircleCheck } from "lucide-react";
import type { Change } from "../App.tsx";
import { useAction } from "../action.ts";
import { isLongEnough, NewPasswordField } from "../NewPasswordField.tsx";

export function Password({
  currentPassword,
  onChange,
  onChanged,
}: {
  currentPassword: string;
  onChange: Change;
  onChanged: (password: string) => void;
}) {
  const [password, setPassword] = useState("");
  const [changed, setChanged] = useState(false);
  const { busy, error, run } = useAction();

  return (
    <form
      className="edit-form"
      onSubmit={(event) => {
        event.preventDefault();
        void run(async () => {
          await onChange((api) =>
            api.password.update({ currentPassword, password }),
          );
          onChanged(password);
          setPassword("");
          setChanged(true);
        });
      }}
    >
      <h2>Password</h2>
      <NewPasswordField
        password={password}
        onChange={(typed) => {
          setPassword(typed);
          setChanged(false);
        }}
      />
      <div className="edit-actions">
        <button
          className="button primary"
          disabled={!isLongEnough(password) || busy}
        >
          Change password
        </button>
      </div>
      {changed && (
        <p className="note" role="status">
          <CircleCheck />
          Password changed.
        </p>
      )}
      {error && (
        <p className="edit-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
