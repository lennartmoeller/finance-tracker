import { LogOut } from "lucide-react";
import type { Change } from "./App.tsx";
import { useAction } from "./action.ts";

export function SignOut({ onChange }: { onChange: Change }) {
  const { busy, error, run } = useAction();

  return (
    <>
      <button
        disabled={busy}
        onClick={() => void run(() => onChange((api) => api.session.remove()))}
      >
        <LogOut />
        Sign out
      </button>
      {error && (
        <p className="edit-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
