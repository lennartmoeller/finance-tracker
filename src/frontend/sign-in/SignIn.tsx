import { useState } from "react";
import { KeyRound } from "lucide-react";
import type { Change, PasskeyPrompts } from "../App.tsx";
import { useAction } from "../action.ts";
import { Field } from "../Field.tsx";
import { confirmed } from "../passkey-prompt.ts";
import "./sign-in.css";

export function SignIn({
  passkeyPrompts,
  onChange,
}: {
  passkeyPrompts: PasskeyPrompts;
  onChange: Change;
}) {
  const [password, setPassword] = useState("");
  const { busy, error, run } = useAction();

  const signInByPasskey = () =>
    onChange(async (api) => {
      const optionsJSON = await api.session.requestPasskey();
      await api.session.createByPasskey(
        await confirmed(passkeyPrompts.startAuthentication({ optionsJSON })),
      );
    });

  return (
    <main className="sign-in">
      <h1>Finance Tracker</h1>
      <form
        className="edit-form"
        onSubmit={(event) => {
          event.preventDefault();
          void run(() => onChange((api) => api.session.create({ password })));
        }}
      >
        <button
          type="button"
          className="button primary"
          disabled={busy}
          onClick={() => void run(signInByPasskey)}
        >
          <KeyRound />
          Sign in with passkey
        </button>
        <div className="sign-in-or">or</div>
        <Field id="password" label="Password">
          <input
            className="input"
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
            }}
          />
        </Field>
        <button className="button secondary" disabled={!password || busy}>
          Sign in with password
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
