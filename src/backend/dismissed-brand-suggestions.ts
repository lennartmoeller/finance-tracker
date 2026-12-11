import type { Pool } from "pg";
import type { DismissedBrandSuggestion } from "@finance-tracker/shared/contract";
import { withApiErrors } from "./database-errors.ts";

export const listDismissedBrandSuggestions = async (db: Pool) =>
  (
    await db.query<DismissedBrandSuggestion>(
      `select counterparty_pattern as "counterpartyPattern" from dismissed_brand_suggestions`,
    )
  ).rows;

export async function createDismissedBrandSuggestion(
  db: Pool,
  { counterpartyPattern }: DismissedBrandSuggestion,
) {
  await withApiErrors(
    db.query(
      `insert into dismissed_brand_suggestions (counterparty_pattern) values ($1)
      on conflict (lower(counterparty_pattern)) do nothing`,
      [counterpartyPattern],
    ),
  );
}

export async function removeDismissedBrandSuggestion(
  db: Pool,
  { counterpartyPattern }: DismissedBrandSuggestion,
) {
  await db.query(
    "delete from dismissed_brand_suggestions where lower(counterparty_pattern) = lower($1)",
    [counterpartyPattern],
  );
}
