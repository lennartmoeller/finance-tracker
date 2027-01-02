import { useState } from "react";
import type { ApiWithToken } from "../App.tsx";
import { useAction } from "../action.ts";
import { Field } from "../Field.tsx";
import { isLongEnough, NewPasswordField } from "../NewPasswordField.tsx";
import "./sign-in.css";

export function Initialize({
  apiWithToken,
  onInitialized,
}: {
  apiWithToken: ApiWithToken;
  onInitialized: () => Promise<unknown>;
}) {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, run } = useAction();

  return (
    <main className="sign-in">
      <h1>Set up Finance Tracker</h1>
      <p>Choose the password you sign in with.</p>
      <form
        className="edit-form"
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            await apiWithToken(token.trim()).password.create({ password });
            await onInitialized();
          });
        }}
      >
        <Field
          id="api-token"
          label="API token"
          message="The token the backend was set up with proves that it's you."
        >
          <input
            className="input"
            id="api-token"
            type="password"
            autoFocus
            autoComplete="off"
            value={token}
            onChange={(event) => {
              setToken(event.target.value);
            }}
          />
        </Field>
        <NewPasswordField password={password} onChange={setPassword} />
        <button
          className="button primary"
          disabled={!token.trim() || !isLongEnough(password) || busy}
        >
          Set password
        </button>
        {error && (
          <p className="edit-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </main>
  );
}
