import { useState } from "react";
import type { Change, PasskeyPrompts } from "../App.tsx";
import { CurrentPassword } from "./CurrentPassword.tsx";
import { Passkey } from "./Passkey.tsx";
import { Password } from "./Password.tsx";

export function Security({
  hasPasskey,
  passkeyPrompts,
  onChange,
}: {
  hasPasskey: boolean;
  passkeyPrompts: PasskeyPrompts;
  onChange: Change;
}) {
  const [currentPassword, setCurrentPassword] = useState<string>();

  if (currentPassword === undefined)
    return (
      <CurrentPassword onChange={onChange} onCorrect={setCurrentPassword} />
    );
  return (
    <>
      <Password
        currentPassword={currentPassword}
        onChange={onChange}
        onChanged={setCurrentPassword}
      />
      <Passkey
        currentPassword={currentPassword}
        hasPasskey={hasPasskey}
        passkeyPrompts={passkeyPrompts}
        onChange={onChange}
      />
    </>
  );
}
