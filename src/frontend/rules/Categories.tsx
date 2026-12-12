import { FolderTree } from "lucide-react";
import type { Category } from "@finance-tracker/shared/contract";
import { byId } from "../by-id.ts";
import { CategoryIcon, CategoryName, categoryIcon } from "../CategoryIcon.tsx";
import {
  categoryFilter,
  categoryLineage,
  categoryPath,
  categoryTree,
  isFolder,
} from "../category-tree.ts";
import { Intro } from "../Intro.tsx";
import { OwnerForm } from "./OwnerForm.tsx";
import type { Kind, OwnerPanelProps } from "./RuleList.tsx";

export const categoryKind: Kind<Category> = {
  noun: "category",
  rows: (data) => categoryTree(data.categories),
  name: (category, data) => (
    <CategoryName
      icon={categoryIcon(byId(data.categories), category)}
      text={category.name}
    />
  ),
  filters: (category, data) => ({
    category: categoryFilter(data.categories, category),
  }),
  counts: (data) => {
    const categories = byId(data.categories);
    const counts = new Map<number | null, number>();
    for (const { categoryId } of data.transactions)
      for (const { id } of categoryLineage(categories, categoryId))
        counts.set(id, (counts.get(id) ?? 0) + 1);
    return counts;
  },
  intro: (
    <Intro
      icon={<FolderTree />}
      title="No categories yet"
      text="A category's rules on brand, counterparty and description assign it to cash transactions."
    />
  ),
  OwnerPanel: CategoryPanel,
};

function CategoryPanel({
  owner: category,
  name,
  rules,
  data,
  onChange,
  onClose,
}: OwnerPanelProps<Category>) {
  const categories = byId(data.categories);
  const parent = categories.get(category?.parentId ?? null);
  const icon = categoryIcon(categories, category);
  return (
    <OwnerForm
      transactions={data.transactions}
      title={category?.name ?? "New category"}
      icon={icon && <CategoryIcon name={icon} />}
      subtitle={parent ? categoryPath(categories, parent) : "Category"}
      fields={[
        { name: "name", label: "Name", placeholder: "Groceries" },
        {
          name: "parentId",
          label: "Parent",
          options: [
            ["", "None"],
            ...data.categories
              .map((other): [string, string] => [
                String(other.id),
                categoryPath(categories, other),
              ])
              .sort(([, a], [, b]) => a.localeCompare(b)),
          ],
        },
        {
          name: "icon",
          label: "Icon",
          icon: { inherited: categoryIcon(categories, parent) },
        },
      ]}
      initial={{
        name: category?.name ?? name,
        parentId: String(category?.parentId ?? ""),
        icon: category?.icon ?? "",
      }}
      rules={
        category && isFolder(data.categories, category) ? undefined : rules
      }
      brands={data.brands}
      onSave={({ name, parentId, icon }, rules) => {
        const input = {
          name,
          parentId: parentId ? Number(parentId) : null,
          icon: icon || null,
          rules,
        };
        return onChange((api) =>
          category
            ? api.category.update({ id: category.id, ...input })
            : api.category.create(input),
        );
      }}
      removal={
        category && {
          label: "Delete category",
          question: `Delete the category “${category.name}”${category.rules.length ? " with its rules" : ""}?`,
          remove: () =>
            onChange((api) => api.category.remove({ id: category.id })),
        }
      }
      onClose={onClose}
    />
  );
}
