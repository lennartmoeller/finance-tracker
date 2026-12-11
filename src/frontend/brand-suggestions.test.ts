import { expect, test } from "vitest";
import type { Transaction } from "@finance-tracker/shared/contract";
import { brandSuggestions } from "./brand-suggestions.ts";

let id = 0;
const paid = (
  counterparty: string | null,
  mark: Partial<Transaction> = {},
): Transaction => ({
  id: ++id,
  accountId: 1,
  cash: {
    date: "2025-01-01",
    amount: "-9.99",
    currency: "EUR",
    counterparty,
    counterpartyIban: null,
    description: null,
  },
  depot: null,
  transferPartnerId: null,
  transferProof: null,
  noTransfer: false,
  probableTransfer: null,
  brandId: null,
  categoryId: null,
  ...mark,
});

const probable = { probableTransfer: { partnerId: null, bank: "PayPal" } };

test("a brand suggestion is a counterparty's spelling whose transactions have no brand, a probable transfer counted like any other", () => {
  const listed = brandSuggestions(
    [
      paid("VISA ANTHROPIC* CLAUDE SUB"),
      paid("visa anthropic* claude sub"),
      paid("VISA ANTHROPIC* CLAUDE SUB"),
      paid("VISA CLAUDE.AI SUBSCRIPTION"),
      paid("Erika Musterfrau", probable),
      paid("AMAZON PAYMENTS EUROPE S.C.A."),
      paid("AMAZON PAYMENTS EUROPE S.C.A.", { brandId: 1 }),
      paid("PayPal Europe S.a.r.l. et Cie S.C.A", { transferPartnerId: 99 }),
      paid(null),
    ],
    [],
  );
  expect(
    listed.map(({ pattern, name, transactions }) => [
      pattern,
      name,
      transactions.length,
    ]),
  ).toEqual([
    ["^VISA ANTHROPIC\\* CLAUDE SUB$", "VISA ANTHROPIC* CLAUDE SUB", 3],
    ["^Erika Musterfrau$", "Erika Musterfrau", 1],
    ["^VISA CLAUDE\\.AI SUBSCRIPTION$", "VISA CLAUDE.AI SUBSCRIPTION", 1],
  ]);
});

test("a dismissal holds with case ignored, also once the most frequent spelling changes", () => {
  const listed = brandSuggestions(
    [paid("VISA Anthropic"), paid("VISA ANTHROPIC"), paid("VISA ANTHROPIC")],
    [{ counterpartyPattern: "^VISA Anthropic$" }],
  );
  expect(listed.map(({ pattern, dismissed }) => [pattern, dismissed])).toEqual([
    ["^VISA ANTHROPIC$", true],
  ]);
});
