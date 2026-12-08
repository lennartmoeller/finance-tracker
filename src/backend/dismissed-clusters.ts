import type { Pool } from "pg";
import type { DismissedCluster } from "@finance-tracker/shared/contract";
import { withApiErrors } from "./database-errors.ts";

export const listDismissedClusters = async (db: Pool) =>
  (
    await db.query<DismissedCluster>(
      `select counterparty_pattern as "counterpartyPattern" from dismissed_clusters`,
    )
  ).rows;

export async function createDismissedCluster(
  db: Pool,
  { counterpartyPattern }: DismissedCluster,
) {
  await withApiErrors(
    db.query(
      `insert into dismissed_clusters (counterparty_pattern) values ($1)
      on conflict (lower(counterparty_pattern)) do nothing`,
      [counterpartyPattern],
    ),
  );
}

export async function removeDismissedCluster(
  db: Pool,
  { counterpartyPattern }: DismissedCluster,
) {
  await db.query(
    "delete from dismissed_clusters where lower(counterparty_pattern) = lower($1)",
    [counterpartyPattern],
  );
}
