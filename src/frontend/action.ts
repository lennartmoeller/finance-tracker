import { useState } from "react";
import { errorMessage } from "@finance-tracker/shared/error-message";

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      setError(errorMessage(failure));
    }
    setBusy(false);
  }

  return { busy, error, setError, run };
}
