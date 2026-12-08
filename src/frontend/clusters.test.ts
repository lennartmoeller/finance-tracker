import { expect, test } from "vitest";
import type { Transaction } from "@finance-tracker/shared/contract";
import { clusters } from "./clusters.ts";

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

test("a suggestion is a counterparty's spelling that two unmarked transactions without a brand share", () => {
  const listed = clusters(
    [
      paid("VISA ANTHROPIC* CLAUDE SUB"),
      paid("visa anthropic* claude sub"),
      paid("VISA ANTHROPIC* CLAUDE SUB"),
      paid("VISA CLAUDE.AI SUBSCRIPTION"),
      paid("VISA CLAUDE.AI SUBSCRIPTION", probable),
      paid("VISA REWE MARKT 4410"),
      paid("VISA REWE MARKT 4410", probable),
      paid("VISA REWE MARKT 4410", probable),
      paid("AMAZON PAYMENTS EUROPE S.C.A."),
      paid("AMAZON PAYMENTS EUROPE S.C.A.", { brandId: 1 }),
      paid("PayPal Europe S.a.r.l. et Cie S.C.A", { transferPartnerId: 99 }),
      paid("PayPal Europe S.a.r.l. et Cie S.C.A", { transferPartnerId: 98 }),
      paid(null),
      paid(null),
    ],
    [],
  );
  expect(
    listed.map(({ pattern, transactions }) => [pattern, transactions.length]),
  ).toEqual([["^VISA ANTHROPIC\\* CLAUDE SUB$", 3]]);
});

test("a probable transfer joins its spelling's suggestion, the largest first", () => {
  const listed = clusters(
    [
      paid("VISA SKY.DE 1272945343"),
      paid("VISA SKY.DE 1272945343"),
      paid("VISA SKY.DE 1272945343", probable),
      paid("WOW wowtv.de"),
      paid("WOW wowtv.de"),
      paid("Hausverwaltung"),
      paid("Hausverwaltung"),
    ],
    [],
  );
  expect(
    listed.map(({ pattern, transactions }) => [pattern, transactions.length]),
  ).toEqual([
    ["^VISA SKY\\.DE 1272945343$", 3],
    ["^Hausverwaltung$", 2],
    ["^WOW wowtv\\.de$", 2],
  ]);
});

test("a dismissal holds with case ignored, also once the most frequent spelling changes", () => {
  const listed = clusters(
    [paid("VISA Anthropic"), paid("VISA ANTHROPIC"), paid("VISA ANTHROPIC")],
    [{ counterpartyPattern: "^VISA Anthropic$" }],
  );
  expect(listed.map(({ pattern, dismissed }) => [pattern, dismissed])).toEqual([
    ["^VISA ANTHROPIC$", true],
  ]);
});
