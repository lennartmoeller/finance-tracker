import { minPasswordLength } from "@finance-tracker/shared/password";
import { Field } from "./Field.tsx";

export const isLongEnough = (password: string) =>
  password.length >= minPasswordLength;

export const NewPasswordField = ({
  password,
  onChange,
}: {
  password: string;
  onChange: (password: string) => void;
}) => (
  <Field
    id="new-password"
    label="New password"
    message={`At least ${String(minPasswordLength)} characters.`}
    invalid={!!password && !isLongEnough(password)}
  >
    <input
      className="input"
      id="new-password"
      type="password"
      autoComplete="new-password"
      value={password}
      onChange={(event) => {
        onChange(event.target.value);
      }}
    />
  </Field>
);
