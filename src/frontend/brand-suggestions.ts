import type {
  DismissedBrandSuggestion,
  RuleInput,
  Transaction,
} from "@finance-tracker/shared/contract";
import { exactly } from "./pattern.ts";

export type BrandSuggestion = {
  pattern: string;
  name: string;
  transactions: Transaction[];
  dismissed: boolean;
};

export const ruleOf = ({ pattern }: BrandSuggestion): RuleInput => ({
  requiredBrandId: null,
  counterpartyPattern: pattern,
  descriptionPattern: null,
});

export const filtersOf = ({ pattern }: BrandSuggestion) => ({
  counterparty: pattern,
});

const counterpartyOf = ({ cash }: Transaction) => cash?.counterparty ?? "";

// Expects the transactions cashFromStart() gives, as the Rules view counts them.
export function brandSuggestions(
  transactions: Transaction[],
  dismissedBrandSuggestions: DismissedBrandSuggestion[],
): BrandSuggestion[] {
  const dismissed = new Set(
    dismissedBrandSuggestions.map(({ counterpartyPattern }) =>
      counterpartyPattern.toLowerCase(),
    ),
  );
  const spellings = Map.groupBy(
    transactions.filter(
      (transaction) =>
        transaction.transferPartnerId === null && counterpartyOf(transaction),
    ),
    (transaction) => counterpartyOf(transaction).toLowerCase(),
  );
  return [...spellings.values()]
    .filter((spelling) => spelling.every(({ brandId }) => brandId === null))
    .map((spelling) => {
      const [name] = [...Map.groupBy(spelling, counterpartyOf)].reduce(
        (most, form) => (form[1].length > most[1].length ? form : most),
      );
      const pattern = exactly(name);
      return {
        pattern,
        name,
        transactions: spelling,
        dismissed: dismissed.has(pattern.toLowerCase()),
      };
    })
    .toSorted(
      (a, b) =>
        b.transactions.length - a.transactions.length ||
        a.name.localeCompare(b.name),
    );
}
