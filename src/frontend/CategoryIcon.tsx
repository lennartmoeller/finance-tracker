import { Suspense, use } from "react";
import type { LucideIcon } from "lucide-react";
import type { Category } from "@finance-tracker/shared/contract";

type Icons = Record<string, LucideIcon | undefined>;

let loading: Promise<Icons> | undefined;

export const loadIcons = () =>
  (loading ??= import("./icon-set.ts").then(({ icons }): Icons => icons));

function Glyph({ name }: { name: string }) {
  const Icon = use(loadIcons())[name];
  return Icon && <Icon />;
}

export function CategoryIcon({ name }: { name: string | null }) {
  return (
    <span className="logo">
      {name && (
        <Suspense>
          <Glyph name={name} />
        </Suspense>
      )}
    </span>
  );
}

export const categoryIcon = (
  categories: Map<number | null, Category>,
  category: Category | undefined,
): string | null =>
  category
    ? (category.icon ??
      categoryIcon(categories, categories.get(category.parentId)))
    : null;

export function CategoryName({
  icon,
  text,
}: {
  icon: string | null;
  text: string;
}) {
  return (
    <span className="named">
      <CategoryIcon name={icon} />
      <span>{text}</span>
    </span>
  );
}
