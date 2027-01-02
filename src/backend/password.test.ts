import { expect, test } from "vitest";
import { hashPassword, matches } from "./password.ts";

test("a stored password accepts itself and nothing else", async () => {
  const stored = await hashPassword("correct horse battery");
  expect(await matches("correct horse battery", stored)).toBe(true);
  expect(await matches("correct horse batter", stored)).toBe(false);
});
