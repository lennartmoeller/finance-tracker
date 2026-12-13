import type { Pool } from "pg";
import type { Transaction } from "@finance-tracker/shared/contract";
import { transfers, type Pairable } from "@finance-tracker/shared/transfers";
import { listAccounts } from "./accounts.ts";
import { logoPaths } from "./logos.ts";
import { matchingRules } from "./rules.ts";

type Listed = Pairable &
  Omit<Transaction, "transferPartnerId" | "transferProof" | "probableTransfer">;

export async function listTransactions(db: Pool): Promise<Transaction[]> {
  const { rows } = await db.query<Listed>(
    `with
      brand as (${matchingRules("brand_id", "cash_transactions cash", "null")}),
      -- Materialized, since the planner takes the brand step for one row and would otherwise join it anew for every category rule.
      branded as materialized (
        select cash.*, brand.id as brand_id from cash_transactions cash
        left join brand on brand.transaction_id = cash.transaction_id
      ),
      category as (${matchingRules("category_id", "branded cash", "cash.brand_id")})
    select
      transactions.id,
      transactions.account_id as "accountId",
      transactions.identity,
      correction.partner_id as "pinnedPartnerId",
      coalesce(correction.transaction_id is not null and correction.partner_id is null, false) as "noTransfer",
      case when cash.transaction_id is not null then json_build_object(
        'date', cash.date,
        'amount', cash.amount::text,
        'currency', cash.currency,
        'counterparty', cash.counterparty,
        'counterpartyIban', cash.counterparty_iban,
        'description', cash.description
      ) end as cash,
      case when depot.transaction_id is not null then json_build_object(
        'date', depot.date,
        'isin', depot.isin,
        'securityName', securities.name,
        'securityLogo', ${logoPaths("security_logo")},
        'type', depot.type,
        'quantity', depot.quantity::text,
        'amount', depot.amount::text,
        'currency', depot.currency,
        'description', depot.description
      ) end as depot,
      brand.id as "brandId",
      coalesce(annotation.category_id, category.id) as "categoryId",
      case when annotation.transaction_id is not null or split.transaction_id is not null then json_build_object(
        'categoryId', annotation.category_id,
        'note', annotation.note,
        'splits', coalesce(split.splits, '[]')
      ) end as annotation
    from transactions
    left join cash_transactions cash on cash.transaction_id = transactions.id
    left join depot_transactions depot on depot.transaction_id = transactions.id
    left join transfer_corrections correction on correction.transaction_id = transactions.id
    left join annotations annotation on annotation.transaction_id = transactions.id
    left join (
      select transaction_id, json_agg(json_build_object(
        'amount', amount::text,
        'categoryId', category_id,
        'note', note
      ) order by id) as splits
      from splits group by transaction_id
    ) split on split.transaction_id = transactions.id
    left join securities on securities.isin = depot.isin
    left join logos security_logo on security_logo.isin = depot.isin
    left join brand on brand.transaction_id = transactions.id
    left join category on category.transaction_id = transactions.id
    where cash.transaction_id is not null or depot.transaction_id is not null
    order by coalesce(cash.date, depot.date) desc, transactions.id desc`,
  );
  const { paired, probable } = transfers(rows, await listAccounts(db));
  return rows.map((row) => {
    const pair = paired.get(row.id);
    return {
      id: row.id,
      accountId: row.accountId,
      cash: row.cash,
      depot: row.depot,
      transferPartnerId: pair?.partnerId ?? null,
      transferProof: pair?.proof ?? null,
      noTransfer: row.noTransfer,
      probableTransfer: probable.get(row.id) ?? null,
      brandId: pair ? null : row.brandId,
      categoryId: pair ? null : row.categoryId,
      annotation: row.annotation,
    };
  });
}
