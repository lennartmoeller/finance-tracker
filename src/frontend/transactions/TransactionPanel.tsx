import type { ReactNode } from "react";
import { Panel } from "../Panel.tsx";

export type Detail = [name: string, value: ReactNode];

export function TransactionPanel({
  label,
  icon,
  title,
  wrapTitle,
  amount,
  subtitle,
  onClose,
  children,
}: {
  label: string;
  icon: ReactNode;
  title: string;
  // A security's name wraps whole; any other name keeps one line, cut with its whole text on hover.
  wrapTitle: boolean;
  amount: string | null;
  subtitle: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Panel
      className="transaction-panel"
      label={label}
      head={
        <>
          {icon}
          <div className="panel-title">
            <div
              className={wrapTitle ? "panel-name wraps" : "panel-name"}
              title={wrapTitle ? undefined : title}
            >
              {title}
            </div>
            <div className="panel-subtitle named">{subtitle}</div>
          </div>
          {amount && <div className="head-amount">{amount}</div>}
        </>
      }
      onClose={onClose}
    >
      {children}
    </Panel>
  );
}

const details = (list: Detail[], className: string) => (
  <dl className={className}>
    {list.map(([name, value]) => (
      <div key={name}>
        <dt>{name}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);

export function Facts({ facts }: { facts: Detail[] }) {
  return <section className="panel-section">{details(facts, "facts")}</section>;
}

// What the bank wrote, per account where the panel shows more than one transaction.
export function BankSection({
  groups,
}: {
  groups: [account: string, details: Detail[]][];
}) {
  const filled = groups.filter(([, list]) => list.length);
  if (!filled.length) return null;
  return (
    <section className="panel-section">
      {filled.map(([account, list]) => (
        <div key={account} className="bank-group">
          {filled.length > 1 && <h4>{account}</h4>}
          {details(list, "details")}
        </div>
      ))}
    </section>
  );
}
