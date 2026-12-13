import type { Pool } from "pg";
import type { Annotation } from "@finance-tracker/shared/contract";
import { withApiErrors } from "./database-errors.ts";

export async function annotateTransaction(
  db: Pool,
  { id, categoryId, note }: Annotation & { id: number },
) {
  await withApiErrors(
    db.query(
      `merge into annotations
      using (select $1::integer as id, $2::integer as category_id, $3::text as note) as input
      on annotations.transaction_id = input.id
      when matched and num_nonnulls(input.category_id, input.note) = 0 then delete
      when matched then update set category_id = input.category_id, note = input.note
      when not matched and num_nonnulls(input.category_id, input.note) > 0 then
        insert (transaction_id, category_id, note) values (input.id, input.category_id, input.note)`,
      [id, categoryId, note],
    ),
  );
}
