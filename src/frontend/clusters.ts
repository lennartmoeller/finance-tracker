import type {
  DismissedCluster,
  RuleInput,
  Transaction,
} from "@finance-tracker/shared/contract";
import { exactly } from "./pattern.ts";

export type Cluster = {
  pattern: string;
  transactions: Transaction[];
  dismissed: boolean;
};

export const ruleOf = ({ pattern }: Cluster): RuleInput => ({
  requiredBrandId: null,
  counterpartyPattern: pattern,
  descriptionPattern: null,
});

export const filtersOf = ({ pattern }: Cluster) => ({ counterparty: pattern });

const counterpartyOf = ({ cash }: Transaction) => cash?.counterparty ?? "";

// Expects the transactions cashFromStart() gives, as the Rules view counts them.
export function clusters(
  transactions: Transaction[],
  dismissedClusters: DismissedCluster[],
): Cluster[] {
  const dismissed = new Set(
    dismissedClusters.map(({ counterpartyPattern }) =>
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
    .filter(
      (spelling) =>
        spelling.filter(({ probableTransfer }) => probableTransfer === null)
          .length >= 2 && spelling.every(({ brandId }) => brandId === null),
    )
    .map((spelling) => {
      const [written] = [...Map.groupBy(spelling, counterpartyOf)].reduce(
        (most, form) => (form[1].length > most[1].length ? form : most),
      );
      const pattern = exactly(written);
      return {
        pattern,
        transactions: spelling,
        dismissed: dismissed.has(pattern.toLowerCase()),
      };
    })
    .toSorted(
      (a, b) =>
        b.transactions.length - a.transactions.length ||
        a.pattern.localeCompare(b.pattern),
    );
}
