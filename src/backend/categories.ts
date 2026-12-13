import { ORPCError } from "@orpc/server";
import type { Pool } from "pg";
import type { Category, RuleInput } from "@finance-tracker/shared/contract";
import { withApiErrors } from "./database-errors.ts";
import { rulesOf, savedRules } from "./rules.ts";

type Saved = Pick<Category, "parentId" | "name" | "icon"> & {
  rules: RuleInput[];
};

const categoryNotFound = () =>
  new ORPCError("NOT_FOUND", { message: "The category does not exist." });

export const listCategories = async (db: Pool) =>
  (
    await db.query<Category>(
      `select id, parent_id as "parentId", name, icon, ${rulesOf("category_id", "categories")}
      from categories order by id`,
    )
  ).rows;

export async function createCategory(
  db: Pool,
  { parentId, name, icon, rules }: Saved,
) {
  await withApiErrors(
    db.query(
      `with owner as (insert into categories (parent_id, name, icon) values ($1, $2, $3) returning id),
      ${savedRules("category_id", "$4")}`,
      [parentId, name, icon, JSON.stringify(rules)],
    ),
  );
}

export async function updateCategory(
  db: Pool,
  { id, parentId, name, icon, rules }: Saved & Pick<Category, "id">,
) {
  const { rowCount } = await withApiErrors(
    db.query(
      `with owner as (update categories set parent_id = $2, name = $3, icon = $4 where id = $1 returning id),
      ${savedRules("category_id", "$5")}`,
      [id, parentId, name, icon, JSON.stringify(rules)],
    ),
  );
  if (!rowCount) throw categoryNotFound();
}

export async function removeCategory(db: Pool, { id }: Pick<Category, "id">) {
  const { rowCount } = await withApiErrors(
    db.query(
      `with emptied as (delete from annotations where category_id = $1 and note is null),
      cleared as (update annotations set category_id = null where category_id = $1 and note is not null)
      delete from categories where id = $1`,
      [id],
    ),
    { categories_parent_id_fkey: "Delete or move its subcategories first." },
  );
  if (!rowCount) throw categoryNotFound();
}
