import { useState, type ReactNode } from "react";
import { ArrowLeftRight, Ban, Pin, PinOff, Undo2 } from "lucide-react";
import type {
  CashTransaction,
  DepotTransaction,
} from "@finance-tracker/shared/contract";
import { negated } from "@finance-tracker/shared/decimal";
import { errorMessage } from "@finance-tracker/shared/error-message";
import { AccountName } from "../AccountName.tsx";
import type { Api, Change } from "../App.tsx";
import { formatAmount, formatDate } from "../format.ts";
import { AmountRow, Note } from "./Annotation.tsx";
import type { Row } from "./Transactions.tsx";

const amountText = (
  { amount, currency }: CashTransaction | DepotTransaction,
  negate = false,
) =>
  amount && currency
    ? formatAmount(negate ? negated(amount) : amount, currency)
    : "";

const daysFrom = (date: string, other: string) =>
  Math.round((Date.parse(other) - Date.parse(date)) / 86_400_000);

function proofText({ id, account, transferProof, partner }: Row) {
  if (!transferProof || !partner) return null;
  if (transferProof.kind === "pinned") return "Pinned by you.";
  if (transferProof.kind === "row")
    return `One row in ${account.bank}'s export.`;
  const [by, other] =
    transferProof.by === id
      ? [account, partner.row.account]
      : [partner.row.account, account];
  return transferProof.kind === "iban"
    ? `The ${by.name} booking's IBAN is the IBAN of ${other.name}.`
    : `The ${by.name} booking names ${other.bank}.`;
}

export function probableText({ part, probableTransfer, suggested }: Row) {
  if (!probableTransfer) return null;
  if (suggested)
    return `${suggested.row.account.name} has ${amountText(suggested.row.part)} on ${formatDate(suggested.row.part.date)}, an opposite amount within 7 days.`;
  const { bank } = probableTransfer;
  return `${part.amount?.startsWith("-") ? "Goes to" : "Comes from"} ${bank ?? ""}, but no ${bank ?? ""} booking of ${amountText(part, true)} lies within 7 days.`;
}

// A transaction's transfer: its sides once paired, else what pins or marks it; sides lists the transactions of the pair the panel shows as rows.
export function TransferSection({
  row,
  rows,
  sides,
  onChange,
}: {
  row: Row;
  rows: Row[];
  sides: Row[];
  onChange: Change;
}) {
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState("");
  const call = (change: (api: Api) => Promise<unknown>) => () => {
    setError("");
    onChange(change).catch((failure: unknown) => {
      setError(errorMessage(failure));
    });
  };
  const action = (icon: ReactNode, label: string, onClick: () => void) => (
    <button key={label} type="button" className="row muted" onClick={onClick}>
      {icon}
      {label}
    </button>
  );
  const candidate = (other: Row) => {
    const days = daysFrom(row.part.date, other.part.date);
    const apart = Math.abs(days);
    return (
      <button
        key={other.id}
        type="button"
        className="row"
        onClick={call((api) =>
          api.transfer.pin({ id: row.id, partnerId: other.id }),
        )}
      >
        <AccountName account={other.account}>
          <small>
            {formatDate(other.part.date)} ·{" "}
            {days === 0
              ? "same day"
              : `${String(apart)} ${apart === 1 ? "day" : "days"} ${days < 0 ? "before" : "after"}`}
            {other.title && ` · ${other.title}`}
          </small>
        </AccountName>
        <span className="hint">
          <Pin />
          Pin
        </span>
      </button>
    );
  };
  // Bookings this one could pin to, closest first; the suggested partner has a row of its own.
  const others = rows
    .filter(
      (other) =>
        other.accountId !== row.accountId &&
        other.part.currency === row.part.currency &&
        row.part.amount !== null &&
        other.part.amount === negated(row.part.amount) &&
        other.transferProof?.kind !== "pinned" &&
        !other.noTransfer &&
        other.id !== row.suggested?.row.id,
    )
    .sort(
      (a, b) =>
        Math.abs(daysFrom(row.part.date, a.part.date)) -
          Math.abs(daysFrom(row.part.date, b.part.date)) || a.id - b.id,
    );
  const section = (text: string | null, body: ReactNode) => (
    <section className="panel-section">
      {text && <p>{text}</p>}
      <div className="rows">{body}</div>
      {error && <p className="field-message invalid">{error}</p>}
    </section>
  );

  if (row.partner) {
    const ids = [row.id, row.partner.row.id];
    return section(
      proofText(row),
      <>
        {sides.map((side) => (
          <AmountRow
            key={side.id}
            label={
              <AccountName account={side.account}>
                <span className="path"> · {formatDate(side.part.date)}</span>
              </AccountName>
            }
            amount={<span className="amount">{amountText(side.part)}</span>}
            note={
              <Note
                key={side.id}
                className="bare note-line"
                id={side.id}
                annotation={side.annotation}
                onChange={onChange}
              />
            }
          />
        ))}
        {row.transferProof?.kind === "pinned"
          ? action(
              <PinOff />,
              "Unpin",
              call((api) => api.transfer.release({ ids })),
            )
          : action(
              <Ban />,
              "Not a transfer",
              call((api) => api.transfer.exclude({ ids })),
            )}
      </>,
    );
  }
  if (row.noTransfer)
    return section(
      "Marked by you as not a transfer.",
      action(
        <Undo2 />,
        "Undo",
        call((api) => api.transfer.release({ ids: [row.id] })),
      ),
    );
  if (row.probableTransfer)
    return section(
      probableText(row),
      <>
        {row.suggested && candidate(row.suggested.row)}
        {choosing
          ? others.map(candidate)
          : others.length > 0 &&
            action(
              <ArrowLeftRight />,
              row.suggested ? "Choose another partner…" : "Choose a partner…",
              () => {
                setChoosing(true);
              },
            )}
        {action(
          <Ban />,
          "Not a transfer",
          call((api) => api.transfer.exclude({ ids: [row.id] })),
        )}
      </>,
    );
  if (!others.length) return null;
  return section(
    null,
    <>
      {action(<ArrowLeftRight />, "Pin as transfer…", () => {
        setChoosing(!choosing);
      })}
      {choosing && others.map(candidate)}
    </>,
  );
}
