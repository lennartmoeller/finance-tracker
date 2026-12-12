import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Sheet } from "lucide-react";
import type { Data, Loading } from "../App.tsx";
import { byId } from "../by-id.ts";
import { CategoryIcon, CategoryName, categoryIcon } from "../CategoryIcon.tsx";
import {
  categoryFilter,
  categoryPath,
  categoryTree,
} from "../category-tree.ts";
import { categoryMonthSums } from "../figures.ts";
import {
  formatAmount,
  formatCount,
  formatMonth,
  formatShortMonth,
} from "../format.ts";
import { Intro } from "../Intro.tsx";
import { Loaded, SkeletonRows } from "../Loaded.tsx";
import { Panel } from "../Panel.tsx";
import { literal } from "../pattern.ts";
import { href, type MonthCell } from "../route.ts";
import { transactionsHref } from "../TransactionsLink.tsx";
import "./cash-flow.css";

type Row = {
  id: number | null;
  depth: number;
  folder: boolean;
  name: string;
  path: string;
  icon: string | null;
  filter: string;
};

type Cell = { sum: string; count: number };

const monthFilter = (month: string) =>
  `${literal(`.${month.slice(5)}.${month.slice(0, 4)}`)}$`;

const inset = (depth: number) => 20 + depth * 12;

const chevronCenter = (depth: number) => inset(depth) + 8;

const openKey = "cash-flow-open-categories";

const storedOpen = (): ReadonlySet<number | null> =>
  new Set(JSON.parse(localStorage.getItem(openKey) ?? "[]") as number[]);

const cashFlowHref = (cell: MonthCell | null) =>
  href({ view: "cash-flow", cell });

export function CashFlow({
  loading,
  cell,
}: {
  loading: Loading;
  cell: MonthCell | null;
}) {
  return (
    <>
      <header className="page-head plain">
        <h1>Cash flow</h1>
      </header>
      <div className="content">
        <Loaded loading={loading} skeleton={<SkeletonRows count={14} />}>
          {(data) => <MonthTable data={data} selected={cell} />}
        </Loaded>
      </div>
    </>
  );
}

function MonthTable({
  data,
  selected,
}: {
  data: Data;
  selected: MonthCell | null;
}) {
  const [open, setOpen] = useState(storedOpen);
  useEffect(() => {
    localStorage.setItem(openKey, JSON.stringify([...open]));
  }, [open]);
  const selectedElement = useRef<HTMLTableCellElement>(null);
  useLayoutEffect(() => {
    selectedElement.current?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }, [selected?.categoryId, selected?.month]);
  const { months, cells } = useMemo(
    () =>
      categoryMonthSums(
        data.transactions,
        data.categories,
        data.settings.transactionsStart,
      ),
    [data],
  );
  if (!months.length)
    return (
      <Intro
        icon={<Sheet />}
        title="No cash transactions yet"
        text="Sync a cash account in the browser extension's popup or import its bank's export under Accounts."
      />
    );

  const categories = byId(data.categories);
  const rows: Row[] = [
    ...categoryTree(data.categories).map(([category, depth, folder]) => ({
      id: category.id,
      depth,
      folder,
      name: category.name,
      path: categoryPath(categories, category),
      icon: categoryIcon(categories, category),
      filter: categoryFilter(data.categories, category),
    })),
    {
      id: null,
      depth: 0,
      folder: false,
      name: "No category",
      path: "No category",
      icon: null,
      filter: "^$",
    },
  ];
  let closedAt = Infinity;
  const hidden = new Set(
    rows.flatMap(({ id, depth, folder }) => {
      if (depth > closedAt) return [id];
      closedAt = folder && !open.has(id) ? depth : Infinity;
      return [];
    }),
  );
  const toggle = (id: number | null) => {
    setOpen((before) =>
      before.has(id)
        ? new Set([...before].filter((other) => other !== id))
        : new Set([...before, id]),
    );
  };
  const isSelected = (id: number | null, month: string) =>
    selected?.categoryId === id && selected.month === month;
  const selectedRow = rows.find(({ id }) => id === selected?.categoryId);
  const selectedCell =
    selected && cells.get(selected.categoryId)?.get(selected.month);

  return (
    <>
      <div className="scroll">
        <table className="cash-flow">
          <thead>
            <tr>
              <th>Category</th>
              {months.map((month) => (
                <th key={month} className="num fit">
                  {formatShortMonth(`${month}-01`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ id, depth, folder, name, icon }) => (
              <tr
                key={id ?? "none"}
                className={hidden.has(id) ? "hidden" : undefined}
              >
                <td style={{ paddingLeft: inset(depth) }}>
                  {Array.from({ length: depth }, (_, level) => (
                    <span
                      key={level}
                      className="guide"
                      style={{ left: chevronCenter(level) }}
                    />
                  ))}
                  <span className="category">
                    {folder ? (
                      <button
                        type="button"
                        className="toggle stretched"
                        aria-label={`${open.has(id) ? "Close" : "Open"} ${name}`}
                        aria-expanded={open.has(id)}
                        onClick={() => {
                          toggle(id);
                        }}
                      >
                        <ChevronRight />
                      </button>
                    ) : (
                      <span className="toggle" />
                    )}
                    <CategoryName icon={icon} text={name} />
                  </span>
                </td>
                {months.map((month) => {
                  const cell = cells.get(id)?.get(month);
                  return cell ? (
                    <td
                      key={month}
                      ref={isSelected(id, month) ? selectedElement : undefined}
                      className={`num filled${isSelected(id, month) ? " selected" : ""}`}
                    >
                      <a
                        className="stretched"
                        data-opens-panel
                        href={cashFlowHref(
                          isSelected(id, month)
                            ? null
                            : { categoryId: id, month },
                        )}
                      >
                        {formatAmount(cell.sum, "EUR")}
                      </a>
                    </td>
                  ) : (
                    <td key={month} />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected && selectedRow && selectedCell && (
        <MonthPanel
          row={selectedRow}
          month={selected.month}
          cell={selectedCell}
          onClose={() => {
            navigation.navigate(cashFlowHref(null));
          }}
        />
      )}
    </>
  );
}

function MonthPanel({
  row,
  month,
  cell,
  onClose,
}: {
  row: Row;
  month: string;
  cell: Cell;
  onClose: () => void;
}) {
  return (
    <Panel
      label="Month sum"
      inAddress
      head={
        <>
          {row.icon && <CategoryIcon name={row.icon} />}
          <div className="panel-title">
            <div className="panel-name">{row.path}</div>
            <div className="panel-amount">{formatAmount(cell.sum, "EUR")}</div>
          </div>
        </>
      }
      onClose={onClose}
    >
      <dl className="fields">
        <div>
          <dt>Month</dt>
          <dd>{formatMonth(`${month}-01`)}</dd>
        </div>
        <div>
          <dt>Transactions</dt>
          <dd>
            <a
              href={transactionsHref({
                category: row.filter,
                date: monthFilter(month),
              })}
            >
              {formatCount(cell.count)}{" "}
              {cell.count === 1 ? "transaction" : "transactions"}
            </a>
          </dd>
        </div>
      </dl>
    </Panel>
  );
}
