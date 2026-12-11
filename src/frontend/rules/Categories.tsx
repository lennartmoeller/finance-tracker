import { FolderTree } from "lucide-react";
import type { Category } from "@finance-tracker/shared/contract";
import type { Data } from "../App.tsx";
import { byId } from "../by-id.ts";
import { CategoryIcon, CategoryName, categoryIcon } from "../CategoryIcon.tsx";
import { categoryPath } from "../category-path.ts";
import { Intro } from "../Intro.tsx";
import { exactly, literal } from "../pattern.ts";
import { OwnerForm } from "./OwnerForm.tsx";
import { byName, type Kind, type OwnerPanelProps } from "./RuleList.tsx";

const isFolder = (data: Data, { id }: Category) =>
  data.categories.some(({ parentId }) => parentId === id);

const tree = (
  data: Data,
  parentId: number | null,
  depth: number,
): [Category, number, boolean][] =>
  data.categories
    .filter((category) => category.parentId === parentId)
    .toSorted(byName)
    .flatMap((category) => [
      [category, depth, isFolder(data, category)],
      ...tree(data, category.id, depth + 1),
    ]);

export const categoryKind: Kind<Category> = {
  noun: "category",
  rows: (data) => tree(data, null, 0),
  name: (category, data) => (
    <CategoryName
      icon={categoryIcon(byId(data.categories), category)}
      text={category.name}
    />
  ),
  filters: (category, data) => {
    const path = categoryPath(byId(data.categories), category);
    return {
      category: isFolder(data, category)
        ? `^${literal(path)}( › |$)`
        : exactly(path),
    };
  },
  counts: (data) => {
    const categories = byId(data.categories);
    const counts = new Map<number | null, number>();
    for (const { categoryId } of data.transactions)
      for (
        let category = categories.get(categoryId);
        category;
        category = categories.get(category.parentId)
      )
        counts.set(category.id, (counts.get(category.id) ?? 0) + 1);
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
      rules={category && isFolder(data, category) ? undefined : rules}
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
