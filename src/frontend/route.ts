import { useMemo, useSyncExternalStore } from "react";

export type Sort = { column: string; descending: boolean };

const transactionTabs = ["cash", "depot", "transfers"] as const;

export type TransactionTab = (typeof transactionTabs)[number];

const transferShows = ["confirmed", "unconfirmed"] as const;

const ruleTabs = ["brands", "categories", "brand-suggestions"] as const;

const settingsTabs = ["general", "security"] as const;

const oneOf = <T extends string>(values: readonly T[], value: unknown) =>
  values.find((known) => known === value);

export type MonthRun = {
  categoryId: number | null;
  from: string;
  to: string;
};

const monthRun = /^(\d+|none):(\d{4}-\d{2})(?:\.\.(\d{4}-\d{2}))?$/;

export type Route =
  | { view: "overview" }
  | {
      view: "transactions";
      tab: TransactionTab;
      filters: Record<string, string>;
      sort: Sort | null;
      show: (typeof transferShows)[number] | null;
    }
  | { view: "accounts"; accountId: number | null }
  | { view: "securities"; isin: string | null }
  | { view: "cash-flow"; selection: MonthRun[] }
  | {
      view: "rules";
      tab: (typeof ruleTabs)[number];
      show: "dismissed" | null;
      brandSuggestion: string | null;
    }
  | { view: "settings"; tab: (typeof settingsTabs)[number] };

export function parseRoute({ pathname, searchParams }: URL): Route {
  const [, view, item = ""] = pathname.split("/");
  switch (view) {
    case "transactions": {
      const { sort, show, ...filters } = Object.fromEntries(
        [...searchParams].filter(([, value]) => value),
      );
      const tab = oneOf(transactionTabs, item) ?? "cash";
      return {
        view,
        tab,
        filters,
        sort: sort
          ? { column: sort.replace(/^-/, ""), descending: sort.startsWith("-") }
          : null,
        show: (tab === "transfers" && oneOf(transferShows, show)) || null,
      };
    }
    case "accounts":
      return { view, accountId: /^\d+$/.test(item) ? Number(item) : null };
    case "securities":
      return { view, isin: item || null };
    case "cash-flow":
      return {
        view,
        selection: item.split(",").flatMap((run) => {
          const [, id, from, to] = monthRun.exec(run) ?? [];
          return id && from
            ? [
                {
                  categoryId: id === "none" ? null : Number(id),
                  from,
                  to: to ?? from,
                },
              ]
            : [];
        }),
      };
    case "rules": {
      const tab = oneOf(ruleTabs, item) ?? "brands";
      const suggestions = tab === "brand-suggestions";
      return {
        view,
        tab,
        show:
          (suggestions &&
            oneOf(["dismissed"] as const, searchParams.get("show"))) ||
          null,
        brandSuggestion:
          (suggestions && searchParams.get("brand-suggestion")) || null,
      };
    }
    case "settings":
      return { view, tab: oneOf(settingsTabs, item) ?? "general" };
    default:
      return { view: "overview" };
  }
}

export function href(route: Route): string {
  switch (route.view) {
    case "overview":
      return "/";
    case "transactions": {
      const query = new URLSearchParams(
        Object.entries(route.filters).filter(([, text]) => text),
      );
      if (route.sort)
        query.set(
          "sort",
          `${route.sort.descending ? "-" : ""}${route.sort.column}`,
        );
      if (route.show) query.set("show", route.show);
      return `/transactions/${route.tab}${query.size ? `?${query.toString()}` : ""}`;
    }
    case "accounts":
      return `/accounts${route.accountId === null ? "" : `/${String(route.accountId)}`}`;
    case "securities":
      return `/securities${route.isin === null ? "" : `/${route.isin}`}`;
    case "cash-flow":
      return `/cash-flow${route.selection
        .map(
          ({ categoryId, from, to }, index) =>
            `${index ? "," : "/"}${String(categoryId ?? "none")}:${from}${to === from ? "" : `..${to}`}`,
        )
        .join("")}`;
    case "rules": {
      const query = new URLSearchParams();
      if (route.show) query.set("show", route.show);
      if (route.brandSuggestion)
        query.set("brand-suggestion", route.brandSuggestion);
      return `/rules/${route.tab}${query.size ? `?${query.toString()}` : ""}`;
    }
    case "settings":
      return `/settings/${route.tab}`;
  }
}

const subscribe = (onChange: () => void) => {
  navigation.addEventListener("currententrychange", onChange);
  return () => {
    navigation.removeEventListener("currententrychange", onChange);
  };
};

export function useRoute() {
  const address = useSyncExternalStore(subscribe, () => location.href);
  return useMemo(() => parseRoute(new URL(address)), [address]);
}
