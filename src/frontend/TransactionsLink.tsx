import { ArrowRightLeft } from "lucide-react";
import type { Account } from "@finance-tracker/shared/contract";
import { href } from "./route.ts";

export const transactionsHref = (
  filters: Record<string, string>,
  tab: Account["type"] = "cash",
) => href({ view: "transactions", tab, filters, sort: null, show: null });

export function TransactionsLink({
  tab = "cash",
  filters,
  className,
  labelled = false,
}: {
  tab?: Account["type"];
  filters: Record<string, string>;
  className?: string | undefined;
  labelled?: boolean;
}) {
  return (
    <a
      className={className}
      title={labelled ? undefined : "Transactions"}
      href={transactionsHref(filters, tab)}
    >
      <ArrowRightLeft />
      {labelled && "Transactions"}
    </a>
  );
}
