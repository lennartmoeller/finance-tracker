import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  ChevronRight,
  EyeOff,
  Inbox,
  Lightbulb,
} from "lucide-react";
import {
  groupAccountNumber,
  iban,
} from "@finance-tracker/shared/account-number";
import type {
  Account,
  Brand,
  CashTransaction,
  Category,
  DepotTransaction,
  Transaction,
} from "@finance-tracker/shared/contract";
import { decimalSum } from "@finance-tracker/shared/decimal";
import { AccountName } from "../AccountName.tsx";
import { accountText } from "../account-text.ts";
import type { Change, Data, Loading } from "../App.tsx";
import { bankLogo } from "../banks.ts";
import {
  brandSuggestions,
  type BrandSuggestion,
} from "../brand-suggestions.ts";
import { byId } from "../by-id.ts";
import { CategoryName, categoryIcon } from "../CategoryIcon.tsx";
import { categoryPath } from "../category-tree.ts";
import { listedCash, fromStart } from "../figures.ts";
import {
  capitalized,
  formatAmount,
  formatCount,
  formatDate,
  formatMoney,
  formatMonth,
  formatPlainAmount,
  formatPlainQuantity,
  formatQuantity,
} from "../format.ts";
import { Intro } from "../Intro.tsx";
import { Loaded, SkeletonRows } from "../Loaded.tsx";
import { Logo } from "../Logo.tsx";
import { pattern } from "../pattern.ts";
import { PatternInput } from "../PatternInput.tsx";
import { href, type Route, type Sort, type TransactionTab } from "../route.ts";
import { ShowSwitch } from "../ShowSwitch.tsx";
import { Tabs } from "../Tabs.tsx";
import { CategorySection, NoteSection } from "./Annotation.tsx";
import {
  BankSection,
  Facts,
  TransactionPanel,
  type Detail,
} from "./TransactionPanel.tsx";
import { probableText, TransferSection } from "./TransferSection.tsx";
import "./transactions.css";

type Part = CashTransaction | DepotTransaction;

type Shown<P extends Part> = {
  part: P;
  icon: ReactNode;
  title: string | null;
};

type CategoryLabels = {
  category: Category | undefined;
  categoryPath: string | undefined;
  categoryIcon: string | null;
};

type Labelled = Transaction &
  CategoryLabels & {
    brand: Brand | undefined;
    note: string | null;
    brandSuggestion: BrandSuggestion | undefined;
  };

// A split's row is its transaction's with the split's own category, note and amount.
export type Row<P extends Part = Part> = Labelled &
  Shown<P> & {
    account: Account;
    partner: Side | undefined;
    suggested: Side | undefined;
    merged: boolean;
    splits: Row<P>[];
    splitIndex: number | null;
  };

type Side = { row: Row; details: () => Detail[] };

// Without fill a column is as wide as its widest content, up to its maximum in pixels; fill columns share the rest, each at least its minimum in pixels or its widest content.
type Column<P extends Part> = {
  name: string;
  fill?: number | "content";
  max?: number;
  className?: string;
  text: (row: Row<P>) => string | null | undefined;
  // A text the cell does not show, which the filter searches beside the text.
  hidden?: (row: Row<P>) => string | null;
  // The text whose length ranks a row for measuring, where the cell shows more than its filter text.
  measure?: (row: Row<P>) => string;
  cell?: (row: Row<P>) => ReactNode;
  order?: (row: Row<P>) => number | string;
  // A split's row shows its own value in this column and leaves the others empty.
  perSplit?: true;
};

type Kind<P extends Part> = {
  shown: (transaction: Labelled) => Shown<P> | null;
  lists: (row: Row<P>) => boolean;
  columns: Column<P>[];
  // What the bank wrote, each only where it wrote something.
  details: (row: Row<P>) => Detail[];
  facts?: (row: Row<P>) => Detail[];
  splits?: true;
};

const categoryLabels = (
  categories: Map<number | null, Category>,
  category: Category | undefined,
): CategoryLabels => ({
  category,
  categoryPath: category && categoryPath(categories, category),
  categoryIcon: categoryIcon(categories, category),
});

const splitRows = <P extends Part>(
  row: Row<P>,
  categories: Map<number | null, Category>,
): Row<P>[] =>
  (row.annotation?.splits ?? []).map((split, splitIndex) => ({
    ...row,
    ...categoryLabels(
      categories,
      categories.get(split.categoryId ?? row.categoryId),
    ),
    note: split.note,
    part: { ...row.part, amount: split.amount },
    splits: [],
    splitIndex,
  }));

const amountOf = (
  { amount, currency }: Part,
  signDisplay?: "exceptZero" | "never",
) => (amount && currency ? formatAmount(amount, currency, signDisplay) : null);

const transferIcon = (
  <span className="logo letter">
    <ArrowLeftRight />
  </span>
);

const sends = ({ part }: Row) => part.amount?.startsWith("-") ?? false;

const categorised = ({ cash, transferPartnerId }: Row) =>
  cash !== null && transferPartnerId === null;

const unlessTransfer = ({ transferPartnerId }: Row, text: string | null) =>
  transferPartnerId === null ? text : null;

const quantityOf = ({ quantity }: DepotTransaction) =>
  quantity && formatQuantity(quantity);

const named = ({ icon }: Row, text: ReactNode) => (
  <span className="named">
    {icon}
    <span>{text}</span>
  </span>
);

const dateColumn: Column<Part> = {
  name: "Date",
  className: "muted",
  text: ({ part }) => formatDate(part.date),
  order: ({ part }) => part.date,
};

const noteColumn: Column<Part> = {
  name: "Note",
  fill: 250,
  text: ({ note }) => note,
  hidden: (row) => unlessTransfer(row, row.part.description),
  perSplit: true,
};

const amountColumn: Column<Part> = {
  name: "Amount",
  className: "num",
  perSplit: true,
  text: ({ part }) => part.amount && formatPlainAmount(part.amount),
  cell: ({ part, merged }) =>
    merged ? (
      <span className="transfer-amount">{amountOf(part, "never")}</span>
    ) : (
      amountOf(part)
    ),
  order: ({ part, merged }) => Number(part.amount ?? 0) * (merged ? -1 : 1),
};

const accountColumn = (
  marksProbable: boolean,
  fill?: "content",
): Column<Part> => ({
  name: "Account",
  ...(fill && { fill }),
  text: ({ account }) => accountText(account),
  measure: ({ account, partner, suggested, probableTransfer }) =>
    [
      account.name,
      partner?.row.account.name ??
        (marksProbable &&
          (suggested?.row.account.name ?? probableTransfer?.bank)),
    ].join(" "),
  cell: (row) => {
    const own = <AccountName account={row.account} />;
    if (row.partner) {
      const partner = <AccountName account={row.partner.row.account} />;
      return (
        <span className="named">
          {sends(row) ? own : partner}
          <ArrowRight className="transfer-arrow" />
          {sends(row) ? partner : own}
        </span>
      );
    }
    const bank = row.probableTransfer?.bank;
    const target =
      marksProbable &&
      (row.suggested ? (
        <AccountName account={row.suggested.row.account} />
      ) : (
        bank && (
          <span className="named">
            <img className="logo" src={bankLogo(bank)} alt="" />
            <span>{bank}?</span>
          </span>
        )
      ));
    if (!target) return own;
    const arrow = <ArrowRight className="transfer-arrow probable" />;
    return (
      <span
        className="named"
        title={`Probably a transfer: ${probableText(row) ?? ""}`}
      >
        {sends(row) ? (
          <>
            {own}
            <span className="named suggested">
              {arrow}
              {target}
            </span>
          </>
        ) : (
          <>
            <span className="named suggested">
              {target}
              {arrow}
            </span>
            {own}
          </>
        )}
      </span>
    );
  },
});

const descriptionOf = ({ description }: Part): Detail[] =>
  description ? [["Description", description]] : [];

const brandSuggestionLink = ({
  pattern,
  dismissed,
  transactions: { length },
}: BrandSuggestion) => (
  <a
    className="brand-suggestion-link"
    href={href({
      view: "rules",
      tab: "brand-suggestions",
      show: dismissed ? "dismissed" : null,
      brandSuggestion: pattern,
    })}
    title={`Open the ${dismissed ? "dismissed " : ""}brand suggestion of ${formatCount(length)} ${length === 1 ? "transaction" : "transactions"}`}
  >
    {dismissed ? <EyeOff /> : <Lightbulb />}
    {formatCount(length)}
  </a>
);

const cashShown = ({ cash, brand }: Labelled): Shown<CashTransaction> | null =>
  cash && {
    part: cash,
    icon: brand && <Logo urls={brand.logo} name={brand.name} />,
    title: brand?.name ?? cash.counterparty,
  };

const cashKind: Kind<CashTransaction> = {
  shown: cashShown,
  lists: ({ transferPartnerId }) => transferPartnerId === null,
  columns: [
    dateColumn,
    accountColumn(false),
    {
      name: "Counterparty",
      max: 300,
      text: ({ brand, part }) => brand?.name ?? part.counterparty,
      hidden: ({ brand, part }) => (brand ? part.counterparty : null),
      cell: (row) =>
        row.brand ? named(row, row.brand.name) : row.part.counterparty,
    },
    {
      name: "Category",
      text: ({ categoryPath }) => categoryPath,
      cell: ({ category, categoryIcon }) =>
        category && <CategoryName icon={categoryIcon} text={category.name} />,
      perSplit: true,
    },
    noteColumn,
    amountColumn,
  ],
  splits: true,
  details: ({ part, brandSuggestion }) => [
    ...(part.counterparty
      ? ([
          [
            "Counterparty",
            <span className="named">
              <span>{part.counterparty}</span>
              {brandSuggestion && brandSuggestionLink(brandSuggestion)}
            </span>,
          ],
        ] satisfies Detail[])
      : []),
    ...(part.counterpartyIban
      ? ([
          [
            "IBAN",
            <span className="isin">
              {groupAccountNumber(part.counterpartyIban, iban.groups)}
            </span>,
          ],
        ] satisfies Detail[])
      : []),
    ...descriptionOf(part),
  ],
};

const depotKind: Kind<DepotTransaction> = {
  shown: ({ depot }) =>
    depot && {
      part: depot,
      icon: <Logo urls={depot.securityLogo} name={depot.securityName} />,
      title: depot.securityName,
    },
  lists: () => true,
  columns: [
    dateColumn,
    accountColumn(false),
    {
      name: "Security",
      text: ({ title, part }) => `${title ?? ""} ${part.isin}`,
      cell: (row) => named(row, row.title),
    },
    {
      name: "Type",
      text: ({ part }) => capitalized(part.type),
      cell: ({ part }) => (
        <span className="type-badge">{capitalized(part.type)}</span>
      ),
    },
    noteColumn,
    {
      name: "Quantity",
      className: "num",
      text: ({ part }) => part.quantity && formatPlainQuantity(part.quantity),
      cell: ({ part }) => quantityOf(part),
      order: ({ part }) => Number(part.quantity ?? 0),
    },
    amountColumn,
  ],
  details: ({ part }) => descriptionOf(part),
  facts: ({ part }) => [
    ["Type", capitalized(part.type)],
    ...(part.quantity
      ? ([["Quantity", quantityOf(part)]] satisfies Detail[])
      : []),
    ["ISIN", <span className="isin">{part.isin}</span>],
  ],
};

const transfersKind: Kind<CashTransaction> = {
  shown: cashShown,
  lists: ({ partner, probableTransfer }) =>
    partner ? partner.row.cash !== null : probableTransfer !== null,
  columns: [dateColumn, accountColumn(true, "content"), amountColumn],
  details: cashKind.details,
};

type TransactionsRoute = Extract<Route, { view: "transactions" }>;

const tabHref = (tab: TransactionTab) =>
  href({ view: "transactions", tab, filters: {}, sort: null, show: null });

const tabs: [TransactionTab, string][] = [
  ["cash", "Cash"],
  ["depot", "Depot"],
  ["transfers", "Transfers"],
];

export function Transactions({
  loading,
  route,
  onChange,
}: {
  loading: Loading;
  route: TransactionsRoute;
  onChange: Change;
}) {
  return (
    <>
      <header className="page-head">
        <h1>Transactions</h1>
        <Tabs
          tabs={tabs.map(([tab, label]) => [tabHref(tab), label])}
          value={tabHref(route.tab)}
        />
        {route.tab === "transfers" && (
          <div className="head-actions">
            <ShowSwitch
              choices={[
                [href({ ...route, show: null }), "All"],
                [href({ ...route, show: "confirmed" }), "Confirmed"],
                [href({ ...route, show: "unconfirmed" }), "Unconfirmed"],
              ]}
              value={href(route)}
            />
          </div>
        )}
      </header>
      <div className="content">
        <Loaded loading={loading} skeleton={<SkeletonRows count={14} />}>
          {(data) => {
            const list = { data, route, onChange };
            switch (route.tab) {
              case "cash":
                return <TransactionList kind={cashKind} {...list} />;
              case "depot":
                return <TransactionList kind={depotKind} {...list} />;
              case "transfers":
                return <TransactionList kind={transfersKind} {...list} />;
            }
          }}
        </Loaded>
      </div>
    </>
  );
}

const paramOf = (name: string) => name.toLowerCase();

type Tree = { open: boolean; forced: boolean };

type Item<P extends Part> = { month: string } | { row: Row<P>; tree?: Tree };

// Each column's text first, then the hidden text its filter also searches; a split's texts also hold its transaction's.
type Texts<P extends Part> = { row: Row<P>; texts: string[][] };

type Searched<P extends Part> = Texts<P> & { splits: Texts<P>[] };

const headHeight = 64;
const measuredTexts = 50;
const monthHeight = 30;
const rowHeight = 32;

function TransactionList<P extends Part>({
  kind,
  data,
  route,
  onChange,
}: {
  kind: Kind<P>;
  data: Data;
  route: TransactionsRoute;
  onChange: Change;
}) {
  const { columns } = kind;
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set());
  const lastValidRegexes = useRef(new Map<string, RegExp>());
  const scrollBox = useRef<HTMLDivElement>(null);
  const address = href(route);

  useEffect(() => {
    scrollBox.current?.scrollTo({ top: 0 });
  }, [address]);

  const { sides, searched } = useMemo(() => {
    const accounts = byId(data.accounts);
    const brands = byId(data.brands);
    const categories = byId(data.categories);
    const start = data.settings.transactionsStart;
    const suggestionOf = new Map(
      brandSuggestions(
        listedCash(data.transactions, start),
        data.dismissedBrandSuggestions,
      ).flatMap((suggestion) =>
        suggestion.transactions.map(({ id }) => [id, suggestion] as const),
      ),
    );
    const sides = new Map(
      data.transactions.flatMap((transaction) => {
        const labelled = {
          ...transaction,
          ...categoryLabels(
            categories,
            transaction.annotation?.splits.length
              ? undefined
              : categories.get(transaction.categoryId),
          ),
          brand: brands.get(transaction.brandId),
          note: transaction.annotation?.note ?? null,
          brandSuggestion: suggestionOf.get(transaction.id),
        };
        const account = accounts.get(transaction.accountId);
        const side =
          account &&
          (sideOf(cashKind, labelled, account) ??
            sideOf(depotKind, labelled, account));
        return side ? [[transaction.id, side] as const] : [];
      }),
    );
    const sideById = (id: number | null | undefined) =>
      id === null || id === undefined ? undefined : sides.get(id);
    for (const { row } of sides.values()) {
      row.partner = sideById(row.transferPartnerId);
      row.suggested = sideById(row.probableTransfer?.partnerId);
    }
    const textsOf = (row: Row<P>) =>
      columns.map(({ text, hidden }) => {
        const behind = hidden?.(row);
        return behind ? [text(row) ?? "", behind] : [text(row) ?? ""];
      });
    return {
      sides: [...sides.values()].map(({ row }) => row),
      searched: [...sides.values()].flatMap(({ row: side }) => {
        const shown = kind.shown(side);
        if (!shown || !fromStart(start, shown.part.date)) return [];
        const row: Row<P> = { ...side, ...shown, splits: [] };
        if (!kind.lists(row)) return [];
        if (kind.splits && row.transferPartnerId === null)
          row.splits = splitRows(row, categories);
        const texts = textsOf(row);
        return [
          {
            row,
            texts,
            splits: row.splits.map((split) => ({
              row: split,
              texts: textsOf(split).map((own, index) => [
                ...own,
                ...(texts[index] ?? []).filter(Boolean),
              ]),
            })),
          },
        ];
      }),
    };
  }, [data, columns, kind]);
  const inScope = useMemo(() => mergedTransfers(searched).length, [searched]);

  // The list renders only the rows in view, so the browser lays out a hidden sample of each column's longest texts over the whole tab to size it.
  const samples = useMemo(() => {
    const picked = new Set<Row<P>>();
    for (const { fill, text, measure = text } of columns) {
      if (typeof fill === "number") continue;
      const byText = new Map<string, Row<P>>();
      for (const row of searched.flatMap(({ row }) => [row, ...row.splits])) {
        const key = measure(row) ?? "";
        if (!byText.has(key)) byText.set(key, row);
      }
      for (const [, row] of [...byText]
        .sort(([a], [b]) => b.length - a.length)
        .slice(0, measuredTexts))
        picked.add(row);
    }
    return [...picked];
  }, [searched, columns]);
  const measured = useRef<HTMLTableElement>(null);
  const [widths, setWidths] = useState<number[]>([]);
  useLayoutEffect(() => {
    setWidths(
      [...(measured.current?.querySelectorAll("thead th") ?? [])].map(
        (th, index) =>
          Math.min(
            Math.ceil(th.getBoundingClientRect().width),
            columns[index]?.max ?? Infinity,
          ),
      ),
    );
  }, [samples, columns]);
  const minWidth = columns.reduce(
    (sum, { fill }, index) =>
      sum + (typeof fill === "number" ? fill : (widths[index] ?? 0)),
    0,
  );

  const filterOf = (name: string) => route.filters[paramOf(name)] ?? "";
  const regexOf = (name: string) => {
    try {
      const regex = pattern(filterOf(name));
      lastValidRegexes.current.set(name, regex);
      return regex;
    } catch {
      return lastValidRegexes.current.get(name);
    }
  };
  const active = columns.flatMap(({ name }, index) => {
    const regex = regexOf(name);
    return filterOf(name) && regex ? [[index, regex] as const] : [];
  });
  const sortOf = (name: string) =>
    route.sort?.column === paramOf(name) ? route.sort : null;
  const nextSort = (name: string): Sort | null =>
    !sortOf(name)
      ? { column: paramOf(name), descending: false }
      : sortOf(name)?.descending
        ? null
        : { column: paramOf(name), descending: true };
  const matches = ({ texts }: Texts<P>) =>
    active.every(([index, regex]) =>
      texts[index]?.some((text) => regex.test(text)),
    );
  // A split transaction lists when one of its splits matches, keeping only the matching splits.
  const matching = searched.flatMap((item) => {
    if (
      route.show !== null &&
      (route.show === "confirmed") !== (item.row.partner !== undefined)
    )
      return [];
    if (!item.splits.length) return matches(item) ? [item] : [];
    const splits = item.splits.filter(matches);
    return splits.length ? [{ ...item, splits }] : [];
  });
  const merged = mergedTransfers(matching);
  const sortColumn = columns.find(({ name }) => sortOf(name));
  const listed = sortColumn
    ? merged.toSorted((a, b) => {
        const [x, y] = sortColumn.order
          ? [sortColumn.order(a.row), sortColumn.order(b.row)]
          : [a.texts, b.texts].map(
              (texts) => texts[columns.indexOf(sortColumn)]?.[0] ?? "",
            );
        const compared =
          typeof x === "number" && typeof y === "number"
            ? x - y
            : String(x).localeCompare(String(y), "de-DE");
        return route.sort?.descending ? -compared : compared;
      })
    : merged;
  const rows = listed.map(({ row }) => row);
  const months = !sortColumn || sortColumn === dateColumn;
  const total = decimalSum(
    matching.flatMap(({ row, splits }) =>
      (splits.length ? splits.map((split) => split.row) : [row]).flatMap(
        ({ part }) => part.amount ?? [],
      ),
    ),
  );
  const isSelected = ({ id, partner }: Row) =>
    selectedId !== null &&
    (id === selectedId || partner?.row.id === selectedId);
  const selected = rows.find(isSelected);
  const items = listed.flatMap(({ row, splits }, index): Item<P>[] => {
    const month =
      months &&
      row.part.date.slice(0, 7) !== rows[index - 1]?.part.date.slice(0, 7)
        ? [{ month: row.part.date }]
        : [];
    if (!splits.length) return [...month, { row }];
    const forced = splits.length < row.splits.length;
    const open = forced || opened.has(row.id);
    return [
      ...month,
      { row, tree: { open, forced } },
      ...(open ? splits.map((split) => ({ row: split.row })) : []),
    ];
  });
  const keyOf = (item: Item<P>) =>
    "month" in item
      ? `month-${item.month.slice(0, 7)}`
      : `${String(item.row.id)}-${String(item.row.splitIndex)}`;
  const toggle = (id: number) => {
    setOpened((before) => {
      const after = new Set(before);
      if (!after.delete(id)) after.add(id);
      return after;
    });
  };
  // Every row of a tab with splits starts with the toggle's slot, so all dates line up.
  const treeCell = (item: { row: Row<P>; tree?: Tree }, content: ReactNode) => {
    if (!kind.splits) return content;
    const { row, tree } = item;
    return (
      <span className="tree-cell">
        {row.splitIndex !== null && <span className="guide" />}
        {tree ? (
          <button
            type="button"
            className="toggle"
            aria-label={`${tree.open ? "Close" : "Open"} the splits`}
            aria-expanded={tree.open}
            disabled={tree.forced}
            onClick={(event) => {
              event.stopPropagation();
              toggle(row.id);
            }}
          >
            <ChevronRight />
          </button>
        ) : (
          <span className="toggle" />
        )}
        {content}
      </span>
    );
  };

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollBox.current,
    estimateSize: (index) =>
      items[index] && "month" in items[index] ? monthHeight : rowHeight,
    getItemKey: (index) => (items[index] ? keyOf(items[index]) : index),
    overscan: 10,
    scrollMargin: headHeight,
  });

  const render = (item: Item<P>) =>
    "month" in item ? (
      <tr key={keyOf(item)} className="month">
        <th colSpan={columns.length}>{formatMonth(item.month)}</th>
      </tr>
    ) : (
      <tr
        key={keyOf(item)}
        className={
          [
            isSelected(item.row) && "selected",
            item.row.splitIndex !== null && "split",
          ]
            .filter(Boolean)
            .join(" ") || undefined
        }
        data-opens-panel
        onClick={() => {
          setSelectedId(isSelected(item.row) ? null : item.row.id);
        }}
      >
        {columns.map(({ name, className, text, cell, perSplit }, index) => {
          const content =
            item.row.splitIndex !== null && !perSplit
              ? null
              : cell
                ? cell(item.row)
                : text(item.row);
          return (
            <td key={name} className={className}>
              {index ? content : treeCell(item, content)}
            </td>
          );
        })}
      </tr>
    );
  const spacer = (height: number) =>
    height > 0 && (
      <tr className="spacer" aria-hidden style={{ height }}>
        <td colSpan={columns.length} />
      </tr>
    );

  const body = () => {
    const shown = virtualizer.getVirtualItems();
    const first = shown[0]?.index ?? 0;
    const isMonth = (index: number) => {
      const item = items[index];
      return item !== undefined && "month" in item;
    };
    let month = first - 1;
    while (month >= 0 && !isMonth(month)) month--;
    const stickyMonth = isMonth(first) ? undefined : items[month];
    const before = (shown[0]?.start ?? headHeight) - headHeight;
    const after =
      virtualizer.getTotalSize() -
      ((shown.at(-1)?.end ?? headHeight) - headHeight);
    return (
      <>
        {spacer(before - (stickyMonth ? monthHeight : 0))}
        {stickyMonth && render(stickyMonth)}
        {shown.map(({ index }) => items[index] && render(items[index]))}
        {spacer(after)}
      </>
    );
  };

  const filter = (name: string, text: string) => {
    history.replaceState(
      null,
      "",
      href({ ...route, filters: { ...route.filters, [paramOf(name)]: text } }),
    );
  };

  return (
    <>
      {searched.length ? (
        <div className="scroll" ref={scrollBox}>
          <div className="measure" aria-hidden>
            <table ref={measured} className={kind.splits && "tree"}>
              <thead>
                <tr>
                  {columns.map(({ name, className }) => (
                    <th key={name} className={className}>
                      <span className="sort">
                        {name}
                        <ArrowDown />
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {samples.map((row) => (
                  <tr key={keyOf({ row })}>
                    {columns.map(
                      ({ name, className, fill, text, cell }, index) => {
                        const content =
                          typeof fill === "number"
                            ? null
                            : cell
                              ? cell(row)
                              : text(row);
                        return (
                          <td key={name} className={className}>
                            {index ? content : treeCell({ row }, content)}
                          </td>
                        );
                      },
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <table
            className={kind.splits ? "fixed tree" : "fixed"}
            style={{ minWidth }}
          >
            <colgroup>
              {columns.map(({ name, fill }, index) => (
                <col
                  key={name}
                  style={{
                    width: fill === undefined ? widths[index] : undefined,
                  }}
                />
              ))}
            </colgroup>
            <thead>
              <tr>
                {columns.map(({ name, className }) => (
                  <th
                    key={name}
                    className={className}
                    aria-sort={
                      sortOf(name)
                        ? sortOf(name)?.descending
                          ? "descending"
                          : "ascending"
                        : undefined
                    }
                  >
                    <a
                      className="sort"
                      href={href({ ...route, sort: nextSort(name) })}
                    >
                      {name}
                      {sortOf(name) &&
                        (sortOf(name)?.descending ? (
                          <ArrowDown />
                        ) : (
                          <ArrowUp />
                        ))}
                    </a>
                  </th>
                ))}
              </tr>
              <tr className="filters">
                {columns.map(({ name, className }) => (
                  <th key={name} className={className}>
                    <PatternInput
                      label={`Filter ${name}`}
                      value={filterOf(name)}
                      onChange={(text) => {
                        filter(name, text);
                      }}
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                body()
              ) : (
                <tr className="no-match">
                  <td colSpan={columns.length}>No matching transactions</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                {columns.map(({ name, className }, index) => (
                  <td key={name} className={className}>
                    {index === 0
                      ? `${formatCount(rows.length)} of ${formatCount(inScope)}`
                      : name === amountColumn.name && formatMoney(total)}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <Intro
          icon={<Inbox />}
          title="No transactions yet"
          text="Sync an account in the browser extension's popup."
        />
      )}
      {selected && (
        <SelectedPanel
          key={selected.id}
          kind={kind}
          row={selected}
          rows={sides}
          categories={data.categories}
          onChange={onChange}
          onClose={() => {
            setSelectedId(null);
          }}
        />
      )}
    </>
  );
}

function sideOf<P extends Part>(
  kind: Kind<P>,
  labelled: Labelled,
  account: Account,
): Side | undefined {
  const shown = kind.shown(labelled);
  if (!shown) return undefined;
  const row: Row<P> = {
    ...labelled,
    ...shown,
    account,
    partner: undefined,
    suggested: undefined,
    merged: false,
    splits: [],
    splitIndex: null,
  };
  return { row, details: () => kind.details(row) };
}

function mergedTransfers<P extends Part>(listed: Searched<P>[]) {
  const ids = new Set(listed.map(({ row }) => row.id));
  return listed.flatMap((item) =>
    !item.row.partner || !ids.has(item.row.partner.row.id)
      ? [item]
      : sends(item.row)
        ? [{ ...item, row: { ...item.row, merged: true } }]
        : [],
  );
}

// A transfer between two cash accounts shows both sides under one head; any other transaction shows itself, and a paired depot transaction its partner as the transfer's side.
function SelectedPanel<P extends Part>({
  kind,
  row,
  rows,
  categories,
  onChange,
  onClose,
}: {
  kind: Kind<P>;
  row: Row<P>;
  rows: Row[];
  categories: Category[];
  onChange: Change;
  onClose: () => void;
}) {
  const { partner } = row;
  const pair =
    partner && row.cash !== null && partner.row.cash !== null
      ? sends(row)
        ? [row, partner.row]
        : [partner.row, row]
      : null;
  const own: [string, Detail[]] = [row.account.name, kind.details(row)];
  const theirs: [string, Detail[]] | null = partner
    ? [partner.row.account.name, partner.details()]
    : null;
  const facts = kind.facts?.(row);
  return (
    <TransactionPanel
      label={pair ? "Transfer" : "Transaction"}
      wrapTitle={row.depot !== null}
      icon={pair ? transferIcon : row.icon}
      title={
        pair
          ? pair.map(({ account }) => account.name).join(" → ")
          : (row.title ?? "")
      }
      amount={amountOf(row.part, pair ? "never" : undefined)}
      subtitle={
        pair ? (
          formatDate(row.part.date)
        ) : (
          <>
            {formatDate(row.part.date)} ·
            <AccountName account={row.account} />
          </>
        )
      }
      onClose={onClose}
    >
      {!pair && (
        <NoteSection
          id={row.id}
          annotation={row.annotation}
          onChange={onChange}
        />
      )}
      {facts && <Facts facts={facts} />}
      {categorised(row) && (
        <CategorySection
          id={row.id}
          annotation={row.annotation}
          amount={row.part.amount ?? "0.00"}
          rulesCategoryId={
            (row.annotation?.categoryId ?? null) === null
              ? row.categoryId
              : undefined
          }
          categories={categories}
          onChange={onChange}
        />
      )}
      <TransferSection
        row={row}
        rows={rows}
        sides={pair ?? (partner ? [partner.row] : [])}
        onChange={onChange}
      />
      <BankSection
        groups={
          !theirs ? [own] : pair?.[1] === row ? [theirs, own] : [own, theirs]
        }
      />
    </TransactionPanel>
  );
}
