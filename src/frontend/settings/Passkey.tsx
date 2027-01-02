import { KeyRound, Plus, Trash } from "lucide-react";
import type { Change, PasskeyPrompts } from "../App.tsx";
import { useAction } from "../action.ts";
import { confirmed } from "../passkey-prompt.ts";

export function Passkey({
  currentPassword,
  hasPasskey,
  passkeyPrompts,
  onChange,
}: {
  currentPassword: string;
  hasPasskey: boolean;
  passkeyPrompts: PasskeyPrompts;
  onChange: Change;
}) {
  const { busy, error, run } = useAction();

  const add = () =>
    onChange(async (api) => {
      const optionsJSON = await api.passkey.requestCreation({
        currentPassword,
      });
      await api.passkey.create(
        await confirmed(passkeyPrompts.startRegistration({ optionsJSON })),
      );
    });

  const remove = () =>
    onChange((api) => api.passkey.remove({ currentPassword }));

  return (
    <section className="edit-form">
      <h2>Passkey</h2>
      <div className="passkey">
        <KeyRound />
        <span>{hasPasskey ? "Set up" : "Not set up"}</span>
        {hasPasskey ? (
          <button
            className="button ghost-danger"
            disabled={busy}
            onClick={() => void run(remove)}
          >
            <Trash />
            Remove
          </button>
        ) : (
          <button
            className="button primary"
            disabled={busy}
            onClick={() => void run(add)}
          >
            <Plus />
            Add
          </button>
        )}
      </div>
      {error && (
        <p className="edit-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
