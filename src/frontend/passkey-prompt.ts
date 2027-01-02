// The browser reports a cancelled, a timed-out and a refused prompt alike, in a technical sentence of its own.
export const confirmed = <Response>(prompt: Promise<Response>) =>
  prompt.catch((failure: unknown) => {
    throw failure instanceof Error && failure.name === "NotAllowedError"
      ? new Error("The passkey wasn't confirmed.")
      : failure;
  });
