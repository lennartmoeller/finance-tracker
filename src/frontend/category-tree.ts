import type { Category } from "@finance-tracker/shared/contract";
import { byId } from "./by-id.ts";
import { byName } from "./by-name.ts";
import { exactly, literal } from "./pattern.ts";

export function categoryPath(
  categories: Map<number | null, Category>,
  category: Category,
): string {
  const parent = categories.get(category.parentId);
  return parent
    ? `${categoryPath(categories, parent)} › ${category.name}`
    : category.name;
}

export const categoryLineage = (
  categories: Map<number | null, Category>,
  id: number | null,
): Category[] => {
  const category = categories.get(id);
  return category
    ? [category, ...categoryLineage(categories, category.parentId)]
    : [];
};

export const isFolder = (categories: Category[], { id }: Category) =>
  categories.some(({ parentId }) => parentId === id);

export function categoryTree(categories: Category[]) {
  const branch = (
    parentId: number | null,
    depth: number,
  ): [category: Category, depth: number, folder: boolean][] =>
    categories
      .filter((category) => category.parentId === parentId)
      .toSorted(byName)
      .flatMap((category) => [
        [category, depth, isFolder(categories, category)],
        ...branch(category.id, depth + 1),
      ]);
  return branch(null, 0);
}

export function categoryFilter(categories: Category[], category: Category) {
  const path = categoryPath(byId(categories), category);
  return isFolder(categories, category)
    ? `^${literal(path)}( › |$)`
    : exactly(path);
}
