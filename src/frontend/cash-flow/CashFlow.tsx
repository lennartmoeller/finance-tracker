import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { ChevronRight, Sheet } from "lucide-react";
import type { Data, Loading } from "../App.tsx";
import { byId } from "../by-id.ts";
import { CategoryIcon, CategoryName, categoryIcon } from "../CategoryIcon.tsx";
import {
  categoryFilter,
  categoryPath,
  categoryTree,
} from "../category-tree.ts";
import { categoryMonthSums, selectionSum } from "../figures.ts";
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
import { href, type MonthRun } from "../route.ts";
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

type Selected = (row: number | null, month: string) => boolean;

// A category's name is the position without a month, which spans its whole row, and a month's header the one without a row, which spans its whole column.
type Position = { row: number | null; month: number | null };

type Gesture = {
  base: Selected;
  anchor: Position;
  corner: Position;
  removes: boolean;
};

const monthFilter = (month: string) =>
  `${literal(`.${month.slice(5)}.${month.slice(0, 4)}`)}$`;

const inset = (depth: number) => 20 + depth * 12;

const chevronCenter = (depth: number) => inset(depth) + 8;

const openKey = "cash-flow-open-categories";

const storedOpen = (): ReadonlySet<number | null> =>
  new Set(JSON.parse(localStorage.getItem(openKey) ?? "[]") as number[]);

const cashFlowHref = (selection: MonthRun[]) =>
  href({ view: "cash-flow", selection });

const inRuns =
  (runs: MonthRun[]): Selected =>
  (row, month) =>
    runs.some(
      ({ categoryId, from, to }) =>
        categoryId === row && from <= month && month <= to,
    );

const markFills = [
  undefined,
  "var(--selection-hover-fill)",
  "var(--selection-fill)",
];

const markColours = [
  "var(--border)",
  "var(--selection-hover)",
  "var(--selection)",
];

// Each month cell owns its bottom line, the row line, its left line, the column line, and the corner where the two meet, the last column its right line and corner too, and each month's header its column line and the first row's top line and corner.
// A line between two cells marked alike stays plain grey, so a selection shows its outline; otherwise it takes the stronger mark, and a corner the strongest line meeting there.
// A mark is a line's width in px: 1 hovered, 2 selected, the row line widened into the cell above it, so no row grows.
// The vertical lines are inset shadows, which end at the row lines, where borders of two colours would meet in a slanted corner.
const edge = (one: number, other: number) =>
  one === other ? 0 : Math.max(one, other);

const lines = (left: number, right: number, bottom: number) => ({
  boxShadow: [
    `inset ${String(Math.max(left, 1))}px 0 0 ${markColours[left] ?? ""}`,
    right && `inset -${String(right)}px 0 0 ${markColours[right] ?? ""}`,
    bottom > 1 && `inset 0 -1px 0 ${markColours[bottom] ?? ""}`,
  ]
    .filter(Boolean)
    .join(", "),
  borderBottomColor: markColours[bottom],
});

function Corner({ mark, side }: { mark: number; side: "left" | "right" }) {
  return (
    mark > 0 && (
      <span
        className="corner"
        style={{
          [side]: 0,
          width: mark,
          height: mark,
          background: markColours[mark],
        }}
      />
    )
  );
}

const between = (value: number, one: number, other: number) =>
  Math.min(one, other) <= value && value <= Math.max(one, other);

function monthRuns(months: string[], selected: (month: string) => boolean) {
  const runs: { from: string; to: string }[] = [];
  months.forEach((month, index) => {
    if (!selected(month)) return;
    const run = runs.at(-1);
    if (run && run.from === months[index - 1]) run.from = month;
    else runs.push({ from: month, to: month });
  });
  return runs.toReversed();
}

export function CashFlow({
  loading,
  selection,
}: {
  loading: Loading;
  selection: MonthRun[];
}) {
  return (
    <>
      <header className="page-head plain">
        <h1>Cash flow</h1>
      </header>
      <div className="content">
        <Loaded loading={loading} skeleton={<SkeletonRows count={14} />}>
          {(data) => <MonthTable data={data} selection={selection} />}
        </Loaded>
      </div>
    </>
  );
}

function MonthTable({
  data,
  selection,
}: {
  data: Data;
  selection: MonthRun[];
}) {
  const [open, setOpen] = useState(storedOpen);
  useEffect(() => {
    localStorage.setItem(openKey, JSON.stringify([...open]));
  }, [open]);
  const address = cashFlowHref(selection);
  const selectedElement = useRef<HTMLTableCellElement>(null);
  useLayoutEffect(() => {
    selectedElement.current?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }, [address]);
  const tableElement = useRef<HTMLTableElement>(null);
  const { months, cells } = useMemo(
    () =>
      categoryMonthSums(
        data.transactions,
        data.categories,
        data.settings.transactionsStart,
      ),
    [data],
  );
  // The browser fits each column only to the rows shown and stretches the table to its view, so the view measures every column with every row shown at its natural width before the first paint, and the header labels keep those widths: Category its widest name, every month the widest month's content.
  useLayoutEffect(() => {
    const table = tableElement.current;
    if (!table) return;
    const closed = [...table.querySelectorAll("tr.hidden")];
    for (const row of closed) row.classList.remove("hidden");
    table.style.width = "max-content";
    table.style.removeProperty("--category-width");
    table.style.removeProperty("--month-width");
    const [category, ...monthHeaders] = [
      ...table.querySelectorAll("thead th"),
    ].map((header) => {
      const { paddingLeft, paddingRight } = getComputedStyle(header);
      return (
        header.getBoundingClientRect().width -
        parseFloat(paddingLeft) -
        parseFloat(paddingRight)
      );
    });
    table.style.setProperty("--category-width", `${String(category ?? 0)}px`);
    table.style.setProperty(
      "--month-width",
      `${String(Math.max(...monthHeaders))}px`,
    );
    table.style.removeProperty("width");
    for (const row of closed) row.classList.add("hidden");
  }, [cells, data.categories]);
  const total = useMemo(
    () =>
      selectionSum(
        data.transactions,
        data.categories,
        data.settings.transactionsStart,
        inRuns(selection),
      ),
    [data, selection],
  );
  const [gesture, setGesture] = useState<Gesture | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [hovered, setHovered] = useState<Position | null>(null);
  const last = useRef<{ gesture: Gesture; address: string } | null>(null);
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
  const shown = rows.filter(({ id }) => !hidden.has(id));
  const inGesture =
    ({ base, anchor, corner, removes }: Gesture): Selected =>
    (row, month) =>
      (anchor.row === null ||
        corner.row === null ||
        between(
          shown.findIndex(({ id }) => id === row),
          anchor.row,
          corner.row,
        )) &&
      (anchor.month === null ||
        corner.month === null ||
        between(months.indexOf(month), anchor.month, corner.month))
        ? !removes
        : base(row, month);
  const chosen = inRuns(selection);
  const isSelected = gesture ? inGesture(gesture) : chosen;
  const mark = (id: number | null | undefined, month: string | undefined) => {
    if (id === undefined || month === undefined) return 0;
    if (isSelected(id, month)) return 2;
    return hovered &&
      (hovered.row === null || shown[hovered.row]?.id === id) &&
      (hovered.month === null || months[hovered.month] === month)
      ? 1
      : 0;
  };
  const first = selection[0];
  const cellHref = (id: number | null, month: string) => {
    const own = cashFlowHref([{ categoryId: id, from: month, to: month }]);
    return own === address ? cashFlowHref([]) : own;
  };

  const press = (event: MouseEvent, at: Position) => {
    if (event.button !== 0) return;
    const extended =
      event.shiftKey && last.current?.address === address
        ? last.current.gesture
        : null;
    const adds = event.metaKey || event.ctrlKey;
    const pressedRows =
      at.row === null ? rows.map(({ id }) => id) : [shown[at.row]?.id ?? null];
    const pressedMonths = at.month === null ? months : [months[at.month] ?? ""];
    setGesture(
      extended
        ? { ...extended, corner: at }
        : {
            base: adds ? chosen : () => false,
            anchor: at,
            corner: at,
            removes:
              adds &&
              pressedRows.every((id) =>
                pressedMonths.every((month) => chosen(id, month)),
              ),
          },
    );
  };
  const enter = (at: Position) => {
    if (gesture) setGesture({ ...gesture, corner: at });
  };
  useEffect(() => {
    if (!gesture) return;
    const release = (event: globalThis.MouseEvent) => {
      setGesture(null);
      const selected = inGesture(gesture);
      const runs = rows.flatMap(({ id }) =>
        monthRuns(months, (month) => selected(id, month)).map((run) => ({
          categoryId: id,
          ...run,
        })),
      );
      const { anchor, corner } = gesture;
      const plainClick =
        !(event.shiftKey || event.metaKey || event.ctrlKey) &&
        anchor.row === corner.row &&
        anchor.month === corner.month;
      const reached = cashFlowHref(runs);
      const target =
        plainClick && reached === address ? cashFlowHref([]) : reached;
      last.current = { gesture, address: target };
      navigation.navigate(target);
    };
    document.addEventListener("mouseup", release);
    return () => {
      document.removeEventListener("mouseup", release);
    };
  });
  const chosenRows = rows.filter(({ id }) =>
    months.some((month) => chosen(id, month)),
  );
  const chosenMonths = months.filter((month) =>
    chosenRows.some(({ id }) => chosen(id, month)),
  );
  const whole = chosenRows.every(({ id }) =>
    months.every((month) => chosen(id, month) === chosenMonths.includes(month)),
  );
  const chosenRuns = monthRuns(months, (month) => chosenMonths.includes(month));
  const allMonths = chosenMonths.length === months.length;
  const allRows = chosenRows.length === rows.length;

  if (!months.length)
    return (
      <Intro
        icon={<Sheet />}
        title="No cash transactions yet"
        text="Sync a cash account in the browser extension's popup or import its bank's export under Accounts."
      />
    );

  return (
    <>
      <div
        className={`scroll${scrolled ? " scrolled" : ""}`}
        onScroll={(event) => {
          setScrolled(event.currentTarget.scrollLeft > 0);
        }}
      >
        <table className="cash-flow" ref={tableElement}>
          <thead>
            <tr>
              <th>
                <span className="category-label">Category</span>
              </th>
              {months.map((month, index) => {
                const top = mark(shown[0]?.id, month);
                return (
                  <th
                    key={month}
                    className="fit month"
                    style={lines(0, 0, top)}
                    data-opens-panel
                    onMouseDown={(event) => {
                      press(event, { row: null, month: index });
                    }}
                    onMouseEnter={() => {
                      enter({ row: null, month: index });
                      setHovered({ row: null, month: index });
                    }}
                    onMouseLeave={() => {
                      setHovered(null);
                    }}
                  >
                    <span className="month-label">
                      {formatShortMonth(`${month}-01`)}
                    </span>
                    <Corner
                      mark={Math.max(
                        top,
                        mark(shown[0]?.id, months[index - 1]),
                      )}
                      side="left"
                    />
                    {index === months.length - 1 && (
                      <Corner mark={top} side="right" />
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ id, depth, folder, name, icon }) => {
              const row = shown.findIndex((other) => other.id === id);
              return (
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
                          className="toggle"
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
                      <span
                        className="row-name stretched"
                        data-opens-panel
                        onMouseDown={(event) => {
                          press(event, { row, month: null });
                        }}
                        onMouseEnter={() => {
                          enter({ row, month: null });
                          setHovered({ row, month: null });
                        }}
                        onMouseLeave={() => {
                          setHovered(null);
                        }}
                      >
                        <CategoryName icon={icon} text={name} />
                      </span>
                    </span>
                  </td>
                  {months.map((month, index) => {
                    const cell = cells.get(id)?.get(month);
                    const at = { row, month: index };
                    const own = mark(id, month);
                    const left = mark(id, months[index - 1]);
                    const below = mark(shown[row + 1]?.id, month);
                    const belowLeft = mark(
                      shown[row + 1]?.id,
                      months[index - 1],
                    );
                    const last = index === months.length - 1;
                    return (
                      <td
                        key={month}
                        ref={
                          first?.categoryId === id && first.to === month
                            ? selectedElement
                            : undefined
                        }
                        className="num month"
                        style={{
                          ...lines(
                            edge(own, left),
                            last ? own : 0,
                            edge(own, below),
                          ),
                          background: markFills[own],
                        }}
                        data-opens-panel
                        onMouseDown={(event) => {
                          press(event, at);
                        }}
                        onMouseEnter={() => {
                          enter(at);
                          setHovered(at);
                        }}
                        onMouseLeave={() => {
                          setHovered(null);
                        }}
                      >
                        {cell && (
                          <a
                            className="stretched"
                            draggable={false}
                            href={cellHref(id, month)}
                            onClick={(event) => {
                              // A mouse press has already selected on release; the link serves the keyboard, a middle click and a new tab.
                              if (event.detail) event.preventDefault();
                            }}
                          >
                            {formatAmount(cell.sum, "EUR")}
                          </a>
                        )}
                        <Corner
                          mark={Math.max(
                            edge(own, left),
                            edge(below, belowLeft),
                            edge(own, below),
                            edge(left, belowLeft),
                          )}
                          side="left"
                        />
                        {last && (
                          <Corner mark={Math.max(own, below)} side="right" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {chosenRows.length > 0 && (
        <MonthPanel
          rows={chosenRows}
          runs={chosenRuns}
          allMonths={allMonths}
          allRows={allRows}
          total={total}
          link={
            whole && total.count > 0
              ? transactionsHref({
                  category: allRows
                    ? ""
                    : chosenRows.map(({ filter }) => filter).join("|"),
                  date: allMonths
                    ? ""
                    : chosenMonths.map(monthFilter).join("|"),
                })
              : null
          }
          onClose={() => {
            navigation.navigate(cashFlowHref([]));
          }}
        />
      )}
    </>
  );
}

function MonthPanel({
  rows,
  runs,
  allMonths,
  allRows,
  total,
  link,
  onClose,
}: {
  rows: Row[];
  runs: { from: string; to: string }[];
  allMonths: boolean;
  allRows: boolean;
  total: { sum: string; count: number };
  link: string | null;
  onClose: () => void;
}) {
  const icon = rows.length === 1 ? rows[0]?.icon : null;
  const single = runs.length === 1 && runs[0]?.from === runs[0]?.to && runs[0];
  const count = `${formatCount(total.count)} ${total.count === 1 ? "transaction" : "transactions"}`;
  return (
    <Panel
      label="Month sum"
      inAddress
      head={
        <>
          {icon && <CategoryIcon name={icon} />}
          <div className="panel-title">
            <div className="panel-name">
              {allRows
                ? "All categories"
                : rows.map(({ path }) => path).join(", ")}
            </div>
            <div className="panel-amount">{formatAmount(total.sum, "EUR")}</div>
          </div>
        </>
      }
      onClose={onClose}
    >
      <dl className="fields">
        <div>
          <dt>{single ? "Month" : "Months"}</dt>
          <dd>
            {single
              ? formatMonth(`${single.from}-01`)
              : allMonths
                ? "All months"
                : runs
                    .map(({ from, to }) =>
                      from === to
                        ? formatShortMonth(`${from}-01`)
                        : `${formatShortMonth(`${from}-01`)} – ${formatShortMonth(`${to}-01`)}`,
                    )
                    .join(", ")}
          </dd>
        </div>
        <div>
          <dt>Transactions</dt>
          <dd>{link ? <a href={link}>{count}</a> : count}</dd>
        </div>
      </dl>
    </Panel>
  );
}
