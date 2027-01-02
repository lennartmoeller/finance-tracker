import { expect, test } from "vitest";
import { issue, redeem } from "./challenges.ts";

test("a challenge counts once, and only for the purpose it was issued for", () => {
  issue("sign-in", { challenge: "a" });
  expect(redeem("creation")("a")).toBe(false);
  expect(redeem("sign-in")("a")).toBe(true);
  expect(redeem("sign-in")("a")).toBe(false);
});
